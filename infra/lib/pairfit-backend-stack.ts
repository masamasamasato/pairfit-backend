import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as iam from "aws-cdk-lib/aws-iam";
import * as scheduler from "aws-cdk-lib/aws-scheduler";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { HttpUserPoolAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import { Construct } from "constructs";
import { WEEKLY_RESULT_CUTOFF } from "../../src/constants";
import {
  DISTRIBUTION_COMMENT,
  HANDLER_EXTENSION,
  HTTP_API_NAME,
  LAMBDA_BUNDLE_TARGET,
  LAMBDA_MEMORY_MB,
  LAMBDA_TIMEOUT_SEC,
  PAIR_MEMBERSHIPS_TABLE,
  SCHEDULER_FLEXIBLE_WINDOW_OFF,
  WALKING_DISTANCES_TABLE,
  WEEKLY_RESULTS_TABLE,
  WEEKLY_RESULT_BATCH_TIMEOUT_SEC,
  WEEKLY_RESULT_HANDLER_EXPORT,
  WEEKLY_RESULT_HANDLER_FILE,
  LIST_API_HEADERS,
  LIST_CORS_ORIGINS,
  LIST_EXPOSED_HEADERS,
  LIST_S3_HEADERS,
  PAIRS_TABLE,
  S3_CORS_MAX_AGE,
  SPOTS_TABLE,
  TRAVEL_TABLE,
  USERS_TABLE,
  USER_CLIENT_NAME,
  USER_POOL_NAME,
  WALKS_TABLE,
  WEIGHT_TABLE,
} from "./constants";
import { listRoutes, type ApiRoute } from "../../src/routes";

type TableKey = "users" | "pairs" | "weightLogs" | "walkSessions" | "spots" | "travelChallenges";

interface RoutePermissions {
  readonly listReadTables: readonly TableKey[];
  readonly listReadWriteTables: readonly TableKey[];
  readonly allowMediaPut?: boolean;
}

// API ごとに必要最小限のテーブル権限・S3 権限だけを付与する
const MAP_PERMISSIONS_BY_OPERATION: Record<ApiRoute["operationId"], RoutePermissions> = {
  getHomeSummary: {
    listReadTables: ["users", "pairs", "weightLogs", "walkSessions", "travelChallenges"],
    listReadWriteTables: [],
  },
  getMe: {
    listReadTables: ["users", "pairs", "weightLogs"],
    listReadWriteTables: [],
  },
  updateMe: {
    listReadTables: ["pairs"],
    listReadWriteTables: ["users", "weightLogs"],
  },
  resetMyData: {
    listReadTables: ["users"],
    listReadWriteTables: ["weightLogs", "walkSessions", "travelChallenges"],
  },
  getPair: {
    listReadTables: ["users", "pairs", "weightLogs"],
    listReadWriteTables: [],
  },
  deletePair: {
    listReadTables: [],
    listReadWriteTables: ["users", "pairs"],
  },
  createPairInvite: {
    listReadTables: ["users"],
    listReadWriteTables: ["pairs"],
  },
  joinPair: {
    listReadTables: ["weightLogs"],
    listReadWriteTables: ["users", "pairs"],
  },
  listWeights: {
    listReadTables: ["users", "weightLogs"],
    listReadWriteTables: [],
  },
  saveWeight: {
    listReadTables: [],
    listReadWriteTables: ["weightLogs"],
  },
  deleteWeight: {
    listReadTables: [],
    listReadWriteTables: ["weightLogs"],
  },
  listWalks: {
    listReadTables: ["users", "walkSessions", "spots"],
    listReadWriteTables: [],
  },
  createWalk: {
    listReadTables: ["users"],
    listReadWriteTables: ["walkSessions", "spots", "travelChallenges"],
  },
  getWalk: {
    listReadTables: ["users", "walkSessions", "spots"],
    listReadWriteTables: [],
  },
  deleteWalk: {
    listReadTables: ["users"],
    listReadWriteTables: ["walkSessions", "spots", "travelChallenges"],
  },
  listSpots: {
    listReadTables: ["users", "spots"],
    listReadWriteTables: [],
  },
  createSpot: {
    listReadTables: ["users"],
    listReadWriteTables: ["spots"],
  },
  updateSpot: {
    listReadTables: ["users"],
    listReadWriteTables: ["spots"],
  },
  deleteSpot: {
    listReadTables: ["users"],
    listReadWriteTables: ["spots"],
  },
  createPresignedUpload: {
    listReadTables: ["users"],
    listReadWriteTables: [],
    allowMediaPut: true,
  },
  listTravelChallenges: {
    listReadTables: ["users", "pairs", "travelChallenges"],
    listReadWriteTables: [],
  },
  selectTravelChallenge: {
    listReadTables: ["users", "pairs"],
    listReadWriteTables: ["travelChallenges"],
  },
};

const REPO_ROOT = path.join(__dirname, "..", "..");

export class PairfitBackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 認証: Amazon Cognito（Sign in with Apple 連携の土台。Apple のキー登録はデプロイ後に行う）
    const userPool = new cognito.UserPool(this, "UserPool", {
      userPoolName: USER_POOL_NAME,
      signInAliases: { email: true },
      selfSignUpEnabled: true,
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const userPoolClient = userPool.addClient("AppClient", {
      userPoolClientName: USER_CLIENT_NAME,
      generateSecret: false,
      authFlows: { userSrp: true },
      supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.COGNITO],
    });

    // データベース: Amazon DynamoDB（全6テーブル、オンデマンド課金）
    const tableDefaults = {
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
    };
    const stringKey = (name: string): dynamodb.Attribute => ({ name, type: dynamodb.AttributeType.STRING });

    const users = new dynamodb.Table(this, "Users", {
      ...tableDefaults,
      tableName: USERS_TABLE,
      partitionKey: stringKey("user_id"),
    });
    const pairs = new dynamodb.Table(this, "Pairs", {
      ...tableDefaults,
      tableName: PAIRS_TABLE,
      partitionKey: stringKey("pair_id"),
    });
    const weightLogs = new dynamodb.Table(this, "WeightLogs", {
      ...tableDefaults,
      tableName: WEIGHT_TABLE,
      partitionKey: stringKey("user_id"),
      sortKey: stringKey("recorded_date"),
    });
    const walkSessions = new dynamodb.Table(this, "WalkSessions", {
      ...tableDefaults,
      tableName: WALKS_TABLE,
      partitionKey: stringKey("user_id"),
      sortKey: stringKey("started_at"),
    });
    const spots = new dynamodb.Table(this, "Spots", {
      ...tableDefaults,
      tableName: SPOTS_TABLE,
      partitionKey: stringKey("pair_id"),
      sortKey: stringKey("spot_id"),
    });
    const travelChallenges = new dynamodb.Table(this, "TravelChallenges", {
      ...tableDefaults,
      tableName: TRAVEL_TABLE,
      partitionKey: stringKey("pair_id"),
      sortKey: stringKey("course_id"),
    });
    const mapTableByKey: Record<TableKey, dynamodb.Table> = {
      users,
      pairs,
      weightLogs,
      walkSessions,
      spots,
      travelChallenges,
    };

    // ストレージ: スポット写真・動画の原本を置くプライベート S3 バケット
    const mediaBucket = new s3.Bucket(this, "MediaBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET, s3.HttpMethods.HEAD],
          allowedOrigins: LIST_CORS_ORIGINS,
          allowedHeaders: LIST_S3_HEADERS,
          exposedHeaders: LIST_EXPOSED_HEADERS,
          maxAge: S3_CORS_MAX_AGE,
        },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // 配信: Amazon CloudFront（S3 OAC 経由で原本を配信する土台）
    const distribution = new cloudfront.Distribution(this, "MediaDistribution", {
      comment: DISTRIBUTION_COMMENT,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(mediaBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
    });

    // API 窓口: Amazon API Gateway（HTTP API）＋ Cognito JWT オーソライザー
    const httpApi = new apigwv2.HttpApi(this, "HttpApi", {
      apiName: HTTP_API_NAME,
      corsPreflight: {
        allowHeaders: LIST_API_HEADERS,
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.PUT,
          apigwv2.CorsHttpMethod.PATCH,
          apigwv2.CorsHttpMethod.DELETE,
        ],
        allowOrigins: LIST_CORS_ORIGINS,
      },
    });

    const authorizer = new HttpUserPoolAuthorizer("CognitoAuthorizer", userPool, {
      userPoolClients: [userPoolClient],
    });

    // API ごとに Lambda とルートを作る
    for (const route of listRoutes) {
      // ID は Handler のファイル名から作る（例：homeSummary.ts → HomeSummaryFunction）
      const fileName = path.basename(route.handler.file, HANDLER_EXTENSION);
      const resourceName = fileName.charAt(0).toUpperCase() + fileName.slice(1);
      const lambdaFn = new NodejsFunction(this, `${resourceName}Function`, {
        entry: path.join(REPO_ROOT, route.handler.file),
        handler: route.handler.exportName,
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        timeout: cdk.Duration.seconds(LAMBDA_TIMEOUT_SEC),
        memorySize: LAMBDA_MEMORY_MB,
        environment: {
          USERS_TABLE: users.tableName,
          PAIRS_TABLE: pairs.tableName,
          WEIGHT_LOGS_TABLE: weightLogs.tableName,
          WALK_SESSIONS_TABLE: walkSessions.tableName,
          SPOTS_TABLE: spots.tableName,
          TRAVEL_CHALLENGES_TABLE: travelChallenges.tableName,
          MEDIA_BUCKET: mediaBucket.bucketName,
        },
        bundling: {
          format: OutputFormat.CJS,
          target: LAMBDA_BUNDLE_TARGET,
          minify: false,
          sourceMap: false,
          forceDockerBundling: false,
        },
      });
      const permissions = MAP_PERMISSIONS_BY_OPERATION[route.operationId];
      for (const tableKey of permissions.listReadTables) {
        mapTableByKey[tableKey].grantReadData(lambdaFn);
      }
      for (const tableKey of permissions.listReadWriteTables) {
        mapTableByKey[tableKey].grantReadWriteData(lambdaFn);
      }
      if (permissions.allowMediaPut) {
        mediaBucket.grantPut(lambdaFn);
      }

      httpApi.addRoutes({
        path: route.path,
        methods: [apigwv2.HttpMethod[route.method]],
        integration: new HttpLambdaIntegration(`${resourceName}Integration`, lambdaFn),
        authorizer: route.authRequired ? authorizer : new apigwv2.HttpNoneAuthorizer(),
      });
    }

    const weeklyResults = new dynamodb.Table(this, "WeeklyResults", {
      ...tableDefaults,
      tableName: WEEKLY_RESULTS_TABLE,
      partitionKey: stringKey("user_id"),
      sortKey: stringKey("week_start"),
    });
    const pairMemberships = new dynamodb.Table(this, "PairMemberships", {
      ...tableDefaults,
      tableName: PAIR_MEMBERSHIPS_TABLE,
      partitionKey: stringKey("user_id"),
      sortKey: stringKey("paired_at"),
    });
    const walkingDistances = new dynamodb.Table(this, "WalkingDistances", {
      ...tableDefaults,
      tableName: WALKING_DISTANCES_TABLE,
      partitionKey: stringKey("user_id"),
      sortKey: stringKey("recorded_date"),
    });
    const weeklyResultFn = new NodejsFunction(this, "FinalizeWeeklyResultsFunction", {
      entry: path.join(REPO_ROOT, WEEKLY_RESULT_HANDLER_FILE),
      handler: WEEKLY_RESULT_HANDLER_EXPORT,
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      timeout: cdk.Duration.seconds(WEEKLY_RESULT_BATCH_TIMEOUT_SEC),
      memorySize: LAMBDA_MEMORY_MB,
      bundling: {
        format: OutputFormat.CJS,
        target: LAMBDA_BUNDLE_TARGET,
        minify: false,
        sourceMap: false,
        forceDockerBundling: false,
      },
    });
    users.grantReadData(weeklyResultFn);
    walkSessions.grantReadData(weeklyResultFn);
    walkingDistances.grantReadData(weeklyResultFn);
    pairMemberships.grantReadData(weeklyResultFn);
    weeklyResults.grantReadWriteData(weeklyResultFn);
    const schedulerRole = new iam.Role(this, "WeeklyResultSchedulerRole", {
      assumedBy: new iam.ServicePrincipal("scheduler.amazonaws.com"),
    });
    weeklyResultFn.grantInvoke(schedulerRole);
    new scheduler.CfnSchedule(this, "WeeklyResultSchedule", {
      flexibleTimeWindow: { mode: SCHEDULER_FLEXIBLE_WINDOW_OFF },
      scheduleExpression: `cron(${WEEKLY_RESULT_CUTOFF.MINUTE} ${WEEKLY_RESULT_CUTOFF.HOUR} ? * ${WEEKLY_RESULT_CUTOFF.WEEKDAY} *)`,
      scheduleExpressionTimezone: WEEKLY_RESULT_CUTOFF.TIME_ZONE,
      target: {
        arn: weeklyResultFn.functionArn,
        roleArn: schedulerRole.roleArn,
      },
    });

    new cdk.CfnOutput(this, "ApiBaseUrl", {
      description: "HTTP API のベース URL",
      value: httpApi.apiEndpoint,
    });
    new cdk.CfnOutput(this, "UserPoolId", {
      description: "Cognito ユーザープール ID",
      value: userPool.userPoolId,
    });
    new cdk.CfnOutput(this, "UserPoolClientId", {
      description: "Cognito ユーザープールクライアント ID",
      value: userPoolClient.userPoolClientId,
    });
    new cdk.CfnOutput(this, "MediaBucketName", {
      description: "スポット写真・動画の原本を保存する S3 バケット名",
      value: mediaBucket.bucketName,
    });
    new cdk.CfnOutput(this, "CloudFrontDomainName", {
      description: "CloudFront の配信ドメイン名",
      value: distribution.distributionDomainName,
    });
  }
}
