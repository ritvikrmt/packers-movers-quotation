# City Professionals Packers & Movers — Digital Inventory Portal

A responsive, production-ready multi-step household inventory and quotation-preparation web application for **City Professionals Packers & Movers**, built with HTML5, CSS3, Vanilla JavaScript, Vercel Serverless Functions, Supabase, and Resend.

## Features

- **8-Step Guided Wizard** with sticky progress indicator and backward/forward navigation without data loss:
  1. Customer Details (validated Name, Mobile Number, optional Email)
  2. Shifting Details (separate Pickup Location, Delivery Location, and Shifting Information with `DD/MM/YYYY` date display and past-date prevention; no pincode fields)
  3. Hall / Living Room Inventory
  4. Bedroom Inventory (Bedroom 1, Bedroom 2, plus dynamic `+ Add Another Bedroom`)
  5. Kitchen Inventory
  6. Other Room-wise Inventory (Bathroom, Other Items, plus dynamic `+ Add Additional Room`)
  7. Final Summary (report-style layout, edit shortcuts, empty row/field hiding, Print Summary, jsPDF Download, and Final Submit)
  8. Submit Confirmation (server-verified reference ID and timestamp)
- **Custom Inventory Items**: Add and remove custom items in any room.
- **Serverless Backend (`/api/submit`)**:
  - Server-side input validation & total recalculation
  - Duplicate submission prevention via `clientRequestId`
  - Persistent storage in Supabase (`inventory_submissions`)
  - Formatted HTML email notification to the company and optional confirmation email to the customer via Resend

## Project Structure

```text
/public
  index.html
  style.css
  app.js
  /assets
    logo.svg
/api
  submit.js
/lib
  database.js
  email.js
  validation.js
/supabase
  schema.sql
.env.example
.vercelignore
package.json
vercel.json
README.md
```

## Setup & Deployment Guide

### 1. Supabase Database Setup
1. Create a project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor** in your Supabase dashboard and run the contents of `supabase/schema.sql`.
3. Copy your **Project URL** (`SUPABASE_URL`) and **Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`) from **Project Settings → API**.

### 2. Email Setup (Resend)
1. Create an account at [resend.com](https://resend.com/) and verify your sending domain.
2. Create an API key (`RESEND_API_KEY`).

### 3. Environment Variables
Configure the following variables in Vercel (**Project Settings → Environment Variables**) and in `.env` for local `vercel dev`:

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `RESEND_API_KEY` | Resend API key for sending emails |
| `EMAIL_FROM` | Verified sender address, e.g. `"City Professionals Packers & Movers <inventory@yourdomain.com>"` |
| `COMPANY_NOTIFICATION_EMAIL` | Company email address that receives new inventory submissions |

### 4. Deploy to Vercel
1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [vercel.com](https://vercel.com/).
3. Add the environment variables listed above.
4. Click **Deploy**.
