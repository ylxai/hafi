const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.resolve(process.cwd(), '.env.production') });

// --- R2 Configuration ---
const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME;

const R2_ENDPOINT = `https://${accountId}.r2.cloudflarestorage.com`;

// --- Validation ---
if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
  console.error('Error: Missing Cloudflare R2 environment variables.');
  process.exit(1);
}

// --- S3 Client Setup ---
const s3 = new S3Client({
  region: 'auto',
  endpoint: R2_ENDPOINT,
  credentials: {
    accessKeyId: accessKeyId,
    secretAccessKey: secretAccessKey,
  },
});

// --- Main Upload Function using Presigned URL ---
async function uploadFileWithPresignedUrl(filePath) {
  try {
    console.log(`Preparing presigned URL for: ${filePath}`);

    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found at ${filePath}`);
    }

    const fileName = path.basename(filePath);
    const destinationKey = `project-backups/${new Date().toISOString().split('T')[0]}/${fileName}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: destinationKey,
      ContentType: 'application/zip',
    });

    // Create the presigned URL
    const signedUrl = await getSignedUrl(s3, command, { expiresIn: 3600 }); // URL is valid for 1 hour

    console.log('✅ Presigned URL created. Starting upload via curl...');

    // Use curl to upload the file with a PUT request
    const curlCommand = `curl -X PUT -T "${filePath}" -H "Content-Type: application/zip" "${signedUrl}"`;
    
    execSync(curlCommand, { stdio: 'inherit' });

    console.log('\n✅ Success! File upload completed.');
    console.log(`Cloudflare R2 Key: ${destinationKey}`);

  } catch (err) {
    console.error('❌ Error during presigned URL upload process:', err);
    process.exit(1);
  }
}

// --- Script Execution ---
const filePath = process.argv[2];
if (!filePath) {
  console.error('Error: Please provide the path to the file to upload.');
  console.error('Usage: bun run scripts/utils/upload_backup.js <path_to_file>');
  process.exit(1);
}

uploadFileWithPresignedUrl(filePath);
