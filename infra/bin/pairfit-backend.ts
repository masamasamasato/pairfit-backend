#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { STACK_DESCRIPTION, STACK_ID } from "../lib/constants";
import { PairfitBackendStack } from "../lib/pairfit-backend-stack";

const cdkApp = new cdk.App();

new PairfitBackendStack(cdkApp, STACK_ID, {
  description: STACK_DESCRIPTION,
});
