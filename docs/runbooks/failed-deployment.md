# Runbook: Failed deployment

## Trigger

- `ApiTargetDown` (`up{job="api"} == 0`) for 2 minutes.
- ECS service cannot reach steady state, or the deployment circuit breaker rolled back.
- ALB target group has no healthy targets after a release.
- Health verification in `.github/workflows/deploy.yml` fails after 20 attempts.

## Impact

The new version may not be serving. If the previous task set was drained before the new
one became healthy, the API can be fully unavailable. The frontend may still load while
API calls fail.

## First 10 minutes

1. Confirm the blast radius:

   ```bash
   curl -sS -o /dev/null -w '%{http_code}\n' https://<api-host>/api/health/live
   curl -sS -o /dev/null -w '%{http_code}\n' https://<api-host>/api/health/ready
   aws elbv2 describe-target-health --target-group-arn <target-group-arn>
   aws ecs describe-services --cluster <cluster> --services <service> \
     --query 'services[0].{status:status,desired:desiredCount,running:runningCount,pending:pendingCount,events:events[0:10]}'
   ```

2. Inspect the rollout and task failures:

   ```bash
   aws ecs list-tasks --cluster <cluster> --service-name <service>
   aws ecs describe-tasks --cluster <cluster> --tasks <task-arn> \
     --query 'tasks[0].{lastStatus:lastStatus,stoppedReason:stoppedReason,containers:containers[].{name:name,exitCode:exitCode,reason:reason}}'
   aws logs tail /ecs/techkraft-booking/api --since 30m --follow
   ```

3. Check whether the task starts at all. Common causes: bad image tag, missing secret,
   missing environment variable, security-group/NAT issue, database unreachable, or the
   process exiting during bootstrap.

4. Compare the current task definition with the previous one:

   ```bash
   aws ecs describe-task-definition --task-definition <family> \
     --query 'taskDefinition.{revision:revision,image:containerDefinitions[0].image,env:containerDefinitions[0].environment,secrets:containerDefinitions[0].secrets}'
   ```

5. Verify the image exists and is the expected immutable SHA:

   ```bash
   aws ecr describe-images --repository-name <repo> \
     --image-ids imageTag=sha-<commit>
   ```

## Local reproduction

```bash
docker compose --profile app build backend
docker compose --profile app up -d postgres backend
docker compose --profile app logs -f backend
curl -sS http://localhost:3000/api/health/ready
```

If the daemon or build is unstable, record that fact; do not claim the image was validated.

## Mitigation options (policy reserved for Nimesh)

- Let the ECS circuit breaker roll back automatically, then investigate the failed
  revision offline.
- Roll back the ECS service/task definition to the last known good revision.
- Fix forward only if the fault is understood and the fix is verified.
- Disable the failing feature path only if a safe, already-implemented switch exists.
- Do **not** run a contract/destructive migration to "fix" the release.

## Metrics and dashboards

- Prometheus targets: `http://<prometheus>/targets`
- API Overview dashboard: request rate, 5xx, active requests
- Application Errors dashboard: 5xx and 503 rates
- ECS/ALB: running task count, unhealthy hosts, target response time

## Follow-up

- Record the task definition revision, image SHA, and rollback revision.
- Add the root cause and the detection gap to the incident notes.
- If the rollout policy itself is wrong, open an ADR update; do not silently change
  deployment percentages or approval policy.

## References

- [Deployment](../DEPLOYMENT.md)
- [ADR 0012](../decisions/0012-ci-cd-and-rollback.md)
- `.github/workflows/deploy.yml`
