#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { PairfitBackendStack } from "../lib/pairfit-backend-stack";

const app = new cdk.App();

new PairfitBackendStack(app, "PairfitBackendStack", {
  description: "PairFit バックエンド（Cognito / HTTP API / Lambda / DynamoDB / S3 / CloudFront）",
});
