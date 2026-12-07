# Development user guide

Start PostgreSQL/API/frontend with `docker compose -f deployment/docker-compose.yml up --build`, or follow the root README for local services. The dashboard and catalogue views use live API records. Add a supplier and medicine, receive a purchase with batch and expiry details, register a retailer, approve the retailer through the API, then place orders through `POST /api/v1/orders`. The API docs provide request schemas. This guide describes a development foundation, not a complete production operating procedure.
