# Internship Progress Report

Run:

1. Install dependencies:

```bash
npm install
```

2. Start server:

```bash
npm start
```

Open http://localhost:3000

The server watches `data.xlsx` and emits live updates to connected clients.

Upload/link an Excel file via the UI: click the **Link Excel** button in the top bar and choose an `.xlsx` file. The server will replace `data.xlsx` with the uploaded file and push updates to clients.

You can also download the current workbook from the **Download Excel** button.

Authentication
--------------
Protected actions (uploading/replacing the Excel file, editing or deleting tasks, and submitting mentor feedback) require HTTP Basic authentication. Default credentials are:

- Username: `admin`
- Password: `password`

Set custom credentials by exporting `ADMIN_USER` and `ADMIN_PASS` environment variables before starting the server:

```bash
export ADMIN_USER=alice
export ADMIN_PASS=s3cr3t
npm start
```

Remote URL
----------
Use the **Link from URL** button to provide a remote `.xlsx` URL. The server will fetch and replace `data.xlsx` (requires authentication).
