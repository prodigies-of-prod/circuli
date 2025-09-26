# Google Cloud Storage Setup Guide

## Prerequisites
1. Google Cloud Platform account
2. Google Cloud project created

## Step 1: Create a Storage Bucket

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Navigate to **Cloud Storage** > **Buckets**
3. Click **Create Bucket**
4. Set bucket name: `renthub-storage`
5. Choose location: `us-central1` (or your preferred region)
6. Choose storage class: `Standard`
7. Choose access control: `Uniform`
8. Click **Create**

## Step 2: Create Service Account

1. Go to **IAM & Admin** > **Service Accounts**
2. Click **Create Service Account**
3. Set name: `renthub-storage-service`
4. Set description: `Service account for RentHub image uploads`
5. Click **Create and Continue**
6. Grant roles:
   - `Storage Object Admin` (for uploading files)
   - `Storage Object Viewer` (for reading files)
7. Click **Continue** and **Done**

## Step 3: Generate Service Account Key

1. Click on the created service account
2. Go to **Keys** tab
3. Click **Add Key** > **Create New Key**
4. Choose **JSON** format
5. Click **Create**
6. Download the JSON file and save it as `renthub-storage-key.json` in the backend root directory

## Step 4: Update Environment Variables

Add these to your `.env` file:

```env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLOUD_KEY_FILE=./renthub-storage-key.json
```

## Step 5: Make Bucket Public (Optional)

If you want images to be publicly accessible:

1. Go to **Cloud Storage** > **Buckets**
2. Click on `renthub-storage`
3. Go to **Permissions** tab
4. Click **Add Principal**
5. Add `allUsers` as principal
6. Grant role: `Storage Object Viewer`
7. Click **Save**

## Step 6: Test Upload

The backend will now automatically upload images to Google Cloud Storage instead of using placeholder URLs.

## Troubleshooting

### Authentication Error
- Ensure the service account key file is in the correct location
- Check that the project ID matches your Google Cloud project

### Permission Denied
- Verify the service account has the correct roles
- Check that the bucket name matches exactly

### File Not Public
- Ensure the bucket is configured for public access
- Check that `makePublic()` is being called in the upload process