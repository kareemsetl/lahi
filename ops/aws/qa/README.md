# QA AWS Deployment

This repo deploys the QA frontend to S3 + CloudFront and the QA API to a shared EC2 host. The Airflow repo deploys its own containers onto the same EC2 host.

## What This Repo Owns

- Static frontend build for `qa.example.com`
- Node API image for `api-qa.example.com`
- QA API host bootstrap and deploy scripts
- Shared QA infrastructure template

## Required GitLab CI Variables

Set these in the frontend/API GitLab project for the `qa` environment:

- `AWS_REGION`
- `AWS_ROLE_ARN`
- `QA_FRONTEND_BUCKET`
- `QA_CLOUDFRONT_DISTRIBUTION_ID`
- `QA_DEPLOY_INSTANCE_ID`
- `QA_API_ECR_REPOSITORY`
- `QA_API_HOSTNAME`
- `QA_API_SECRET_ID`
- `QA_FRONTEND_URL`
- `QA_API_URL`
- `QA_REPO_PATH_ON_HOST`

## Required API Secret Values

Store the QA API runtime secret in Secrets Manager as a JSON object:

```json
{
  "DATABASE_URL": "postgresql://...",
  "NODE_ENV": "production",
  "PORT": "8080",
  "CORS_ALLOWED_ORIGINS": "https://qa.example.com",
  "PG_SSL": "true",
  "PG_SSL_REJECT_UNAUTHORIZED": "true"
}
```

## Initial EC2 Host Bootstrap

1. Launch the CloudFormation stack from `ops/aws/qa/cloudformation/qa-stack.yaml`.
2. Clone this repo onto the EC2 host, for example to `/opt/lahi/lahi-frontend`.
3. Run `ops/aws/qa/bootstrap-ec2.sh` as root once.
4. Clone the Airflow repo onto the same host, for example `/opt/lahi/lahi-airflow`.
5. Verify the EC2 instance can pull from ECR and read the API and Airflow secrets.

## Frontend Deploy Flow

The GitLab pipeline for the `qa` branch:

1. Builds the Vite frontend.
2. Syncs `dist/` to the QA S3 bucket.
3. Invalidates the CloudFront distribution.

## API Deploy Flow

The GitLab pipeline for the `qa` branch:

1. Builds and pushes the API Docker image to ECR.
2. Uses SSM Run Command to tell the EC2 host to:
   - `git fetch origin qa`
   - reset to `origin/qa`
   - pull the latest secret from Secrets Manager
   - pull the latest API image from ECR
   - restart the API compose project

## Database Ownership

The QA database is expected to be prepared by the Airflow pipeline. This repo reads the `silver` and `gold` schemas but does not automatically migrate the QA medallion tables as part of deployment.
