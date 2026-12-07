# Deployment guide

The included Compose file is for controlled development. For production, provision a private PostgreSQL service, set a high-entropy secret and strong database credentials, configure TLS at a reverse proxy, restrict CORS, add private object storage, backups and monitoring, apply database migrations, and verify recovery before onboarding real records. Authentication, RBAC, file privacy and migrations are not yet complete, so this build is not ready for public production deployment.
