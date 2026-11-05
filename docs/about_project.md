# About Multi-Tenant SaaS CRM

## Overview
This project is a **Multi-Tenant SaaS CRM (Customer Relationship Management)** platform. It is designed to allow multiple companies (organizations) to sign up, manage their teams, and track their sales pipelines from leads to closed deals. 

The architecture ensures strict data isolation between organizations (multi-tenancy) while providing robust Role-Based Access Control (RBAC) within each organization.

## Core Features
* **Multi-Tenancy**: Data is securely partitioned by `organization_id`.
* **Team Management**: Organizations can invite members and assign them specific roles.
* **Role-Based Access Control (RBAC)**: Fine-grained permissions (e.g., `leads.create`, `deals.read`, `organizations.update`) ensure users only see and do what they are authorized to.
* **Sales Pipeline**:
  * **Leads**: Track potential clients.
  * **Customers**: Converted leads who are actively engaging.
  * **Deals**: Revenue opportunities associated with customers, tracked through various stages (prospecting, proposal, negotiation, won/lost).
* **Activity Tracking**: Log calls, emails, and meetings associated with leads, customers, or deals.
* **Task Management**: Create and assign actionable tasks to team members.
* **Notes**: Attach text notes to records for context.
* **Audit Logging**: Track important user actions for security and compliance.

## Technology Stack
* **Backend**: Node.js with Express 5
* **Database**: PostgreSQL (using `pg` pool)
* **Authentication**: JWT-based (Access Tokens and HTTP-only Refresh Tokens)
* **Future/Planned**: Redis for caching, BullMQ for job queues, Docker for containerization.

## Business Flow
1. **Company signs up** → Organization is created along with an Admin user.
2. **Admin setup** → Admin invites employees and assigns roles.
3. **Lead Generation** → Employees create and manage Leads.
4. **Conversion** → A Lead becomes a Customer.
5. **Sales Process** → Customer has Deals created against them.
6. **Ongoing Management** → Activities, Tasks, and Notes are logged against Leads, Customers, and Deals continuously.

## Security & Architecture
* **Strict Foreign Keys**: Almost all tables reference the `organizations` table to enforce tenant boundaries.
* **Row-Level Integrity**: Checks are in place to ensure activities, notes, and tasks belong to exactly one entity (a lead, customer, or deal).
* **Transactions**: Multi-step operations (like creating an organization and its first admin) are wrapped in database transactions to prevent orphaned data.
