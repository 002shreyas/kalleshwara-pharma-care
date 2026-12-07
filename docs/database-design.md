# Database design

Core tables: suppliers, medicines, retailers, purchases, batches, orders, order_lines, payments, and stock_movements. Order lines snapshot the medicine name, batch and unit price. Batch expiry is checked during receipt and FEFO order allocation. Add Alembic-managed migrations and additional audit, session, permission, import and integration tables before rollout.
