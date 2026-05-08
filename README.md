# Task Overview

You are working on the backend of a proof-of-skills marketplace similar to Utkrusht, where candidates purchase and complete assessments. A Node.js Express service backed by MongoDB manages **assessment orders**, exposes REST APIs for querying them, and runs a background worker that periodically processes `PENDING` orders. The service is fully functional and passes basic correctness tests, but it exhibits subtle performance issues: under realistic traffic, API endpoints slow down, MongoDB CPU usage increases, and the Node.js process shows steadily growing memory usage over time. This task is **balanced** in focus: you are expected to reason about both MongoDB query behavior and Node.js API design to deliver intermediate-level performance improvements.

## Database Access

- **Host**: `<DROPLET_IP>`
- **Port**: `27017`
- **Database name**: `utkrusht`
- **Username**: `ut_user`
- **Password**: `ut_password`
- **API**: `http://<DROPLET_IP>:3000`

You can connect using any preferred MongoDB client (e.g., mongosh, MongoDB Compass) to inspect collections, run explain() queries, and analyze performance.

## Objectives

- Analyze the current implementation and identify the main sources of API latency, excessive database load, and memory growth across both the REST endpoints and the background worker
- Optimize MongoDB access patterns so queries use targeted filters, projections, and indexes instead of fetching entire collections and processing in memory
- Eliminate N+1 and full-scan query patterns in the order retrieval and user-order listing endpoints
- Refine the background order-processing worker to handle orders in bounded batches rather than loading the full pending queue each cycle
- Maintain all existing API contracts and functional correctness — only latency, throughput, and resource usage should improve

## How to Verify

- `GET /api/orders` should return all orders with their metadata; compare response time before and after your changes
- `GET /api/orders?status=PENDING` should filter orders efficiently at the database level without scanning the full collection
- `GET /api/orders/<order_id>` should return the order along with its processing logs — verify it does not scan the entire logs collection
- `GET /api/users/<user_id>/orders` should return only that user's orders without loading all orders into memory first
- `GET /api/orders/pending/summary` should return count, total amount, and per-user breakdown — verify it uses database-level aggregation rather than in-memory computation
- Use `db.orders.find({status: "PENDING"}).explain("executionStats")` in mongosh to confirm queries use indexes after your changes
- Run the service for several minutes and observe that memory usage remains stable rather than growing over time

## Helpful Tips

- Consider how the background order-processing loop interacts with MongoDB and whether it is reading or writing more data than is necessary for each cycle.
- Consider structuring Express layers so routing, controllers, services, and data access remain easy to reason about when you refactor for performance.
- Think about how asynchronous operations in the background worker and API handlers impact the event loop when they involve many concurrent database calls.
- Explore whether the API endpoints are fetching only the data actually needed for their responses or if they are over-fetching and then trimming in memory.
- Review how query patterns align with the way documents are modeled in MongoDB and how that impacts performance.