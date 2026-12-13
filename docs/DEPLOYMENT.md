# Deployment Review Checklist

See the [root README](../README.md#proposed-aws-architecture) for AWS topology, the sandbox,
Terraform validation commands, and the CI/CD overview. The
[manual release workflow](../.github/workflows/deploy.yml) is an example, not a verified deployment.

- [ ] Review an account-backed plan, cost, encrypted and locked state, CIDRs, IAM, secrets,
      TLS/DNS, CORS, and Swagger exposure. Do not apply the assignment scaffold.
- [ ] Configure GitHub `production` environment reviewers and repository/environment-scoped
      OIDC. Supply the workflow variables and bootstrap the ECR image and ECS service.
- [ ] Fix and verify migration execution from inside the private network before enabling it.
      The example uses a GitHub-hosted runner, which has no configured path to private RDS.
      An in-VPC one-off task is an option. Run only approved expand migrations before rollout;
      schedule contract changes separately after older code no longer needs the old schema.
- [ ] Verify the ECS circuit breaker and manual rollback path. A failure in the workflow’s
      separate public readiness probe does not itself trigger the ECS circuit breaker. The
      frontend job can run in parallel with the API rollout; keep releases compatible or make
      the dependency explicit before requiring sequential rollout.
- [ ] Agree on canary, approval, and rollback rules; test recovery, restores, and deployment
      failure before making availability claims.

Both Terraform environments passed local validation. No AWS plan, apply, GitHub Actions
execution, production migration, canary, or rollback drill was performed.
