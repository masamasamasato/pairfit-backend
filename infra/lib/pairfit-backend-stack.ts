import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { HttpUserPoolAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import { Construct } from "constructs";
import { routes } from "../../src/routes";

const ROOT = path.join(__dirname, "..", "..");

export class PairfitBackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 認証: Amazon Cognito（Sign in with Apple 連携の土台。Apple のキー登録はデプロイ後に行う）
    const userPool = new cognito.UserPool(this, "UserPool", {
      userPoolName: "pairfit-users",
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
      userPoolClientName: "pairfit-ios",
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
    const str = (name: string): dynamodb.Attribute => ({ name, type: dynamodb.AttributeType.STRING });

    const users = new dynamodb.Table(this, "Users", {
      ...tableDefaults,
      tableName: "Users",
      partitionKey: str("user_id"),
    });
    const pairs = new dynamodb.Table(this, "Pairs", {
      ...tableDefaults,
      tableName: "Pairs",
      partitionKey: str("pair_id"),
    });
    const weightLogs = new dynamodb.Table(this, "WeightLogs", {
      ...tableDefaults,
      tableName: "WeightLogs",
      partitionKey: str("user_id"),
      sortKey: str("recorded_date"),
    });
    const walkSessions = new dynamodb.Table(this, "WalkSessions", {
      ...tableDefaults,
      tableName: "WalkSessions",
      partitionKey: str("user_id"),
      sortKey: str("started_at"),
    });
    const spots = new dynamodb.Table(this, "Spots", {
      ...tableDefaults,
      tableName: "Spots",
      partitionKey: str("pair_id"),
      sortKey: str("spot_id"),
    });
    const travelChallenges = new dynamodb.Table(this, "TravelChallenges", {
      ...tableDefaults,
      tableName: "TravelChallenges",
      partitionKey: str("pair_id"),
      sortKey: str("course_id"),
    });
    const tables = [users, pairs, weightLogs, walkSessions, spots, travelChallenges];

    // ストレージ: スポット写真・動画の原本を置くプライベート S3 バケット
    const mediaBucket = new s3.Bucket(this, "MediaBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET, s3.HttpMethods.HEAD],
          allowedOrigins: ["*"],
          allowedHeaders: ["*"],
          exposedHeaders: ["ETag"],
          maxAge: 3000,
        },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // 配信: Amazon CloudFront（S3 OAC 経由で原本を配信する土台）
    const distribution = new cloudfront.Distribution(this, "MediaDistribution", {
      comment: "PairFit スポット写真・動画の配信",
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(mediaBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
    });

    // バックエンド処理: AWS Lambda（Node.js 22 / TypeScript を esbuild でバンドル）
    // ルーティングファイルに定義した API ごとに Lambda を作る
    const functions = routes.map((route) => {
      // ID は Handler のファイル名から作る（例：homeSummary.ts → HomeSummaryFunction）
      const fileName = path.basename(route.handler.file, ".ts");
      const resourceName = fileName.charAt(0).toUpperCase() + fileName.slice(1);
      const fn = new NodejsFunction(this, `${resourceName}Function`, {
        entry: path.join(ROOT, route.handler.file),
        handler: route.handler.exportName,
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        timeout: cdk.Duration.seconds(10),
        memorySize: 256,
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
          target: "node22",
          minify: false,
          sourceMap: false,
          forceDockerBundling: false,
        },
      });
      for (const table of tables) {
        table.grantReadWriteData(fn);
      }
      mediaBucket.grantReadWrite(fn);

      return { route, resourceName, fn };
    });

    // API 窓口: Amazon API Gateway（HTTP API）＋ Cognito JWT オーソライザー
    const httpApi = new apigwv2.HttpApi(this, "HttpApi", {
      apiName: "pairfit-api",
      corsPreflight: {
        allowHeaders: ["authorization", "content-type"],
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.PUT,
          apigwv2.CorsHttpMethod.PATCH,
          apigwv2.CorsHttpMethod.DELETE,
        ],
        allowOrigins: ["*"],
      },
    });

    const authorizer = new HttpUserPoolAuthorizer("CognitoAuthorizer", userPool, {
      userPoolClients: [userPoolClient],
    });

    for (const { route, resourceName, fn } of functions) {
      httpApi.addRoutes({
        path: route.path,
        methods: [apigwv2.HttpMethod[route.method]],
        integration: new HttpLambdaIntegration(`${resourceName}Integration`, fn),
        authorizer: route.authRequired ? authorizer : new apigwv2.HttpNoneAuthorizer(),
      });
    }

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
