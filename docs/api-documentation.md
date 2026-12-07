# API

Interactive OpenAPI documentation is served at `/docs` when the API is running. Current routes under `/api/v1`: authentication (login/logout/current user), dashboard, medicines, suppliers, retailers (register and approve), purchases (create/list), inventory/batches, orders (create/list/dispatch/cancel), and payments. Administrative routes require a valid HTTP-only session cookie and role; retailer registration is public, but automated account creation is not implemented yet. Password reset, staff account management and MFA remain to be built.
