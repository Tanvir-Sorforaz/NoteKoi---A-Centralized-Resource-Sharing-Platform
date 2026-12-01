import "dotenv/config";
import { config } from "../src/config/index.js";

async function main() {
  const { clientId, clientSecret, refreshToken, apiBaseUrl } = config.drive;

  if (!clientId || !clientSecret || !refreshToken) {
    console.error("Missing Google Drive OAuth configuration (GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN).");
    process.exit(1);
  }

  // Request OAuth access token using refresh_token
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });

  if (!tokenResponse.ok) {
    const errorText = await tokenResponse.text();
    console.error(`Failed to refresh Google OAuth token (${tokenResponse.status}): ${errorText}`);
    process.exit(1);
  }

  const tokenData = (await tokenResponse.json()) as { access_token?: string };
  const accessToken = tokenData.access_token;

  if (!accessToken) {
    console.error("Google OAuth token response did not include access_token.");
    process.exit(1);
  }

  const folderName = "NoteKoi-Storage";
  const searchUrl = `${apiBaseUrl}/files?q=${encodeURIComponent(
    `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  )}&fields=files(id,name)`;

  const listResponse = await fetch(searchUrl, {
    headers: { authorization: `Bearer ${accessToken}` },
  });

  if (!listResponse.ok) {
    const errorText = await listResponse.text();
    console.error(`Failed to search Google Drive folders (${listResponse.status}): ${errorText}`);
    process.exit(1);
  }

  const listData = (await listResponse.json()) as { files?: Array<{ id: string; name: string }> };
  let folderId = listData.files && listData.files.length > 0 ? listData.files[0].id : null;

  if (!folderId) {
    const createResponse = await fetch(`${apiBaseUrl}/files`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error(`Failed to create Google Drive folder (${createResponse.status}): ${errorText}`);
      process.exit(1);
    }

    const created = (await createResponse.json()) as { id?: string };
    if (!created.id) {
      console.error("Folder creation response did not include an ID.");
      process.exit(1);
    }
    folderId = created.id;
  }

  console.log(`GOOGLE_DRIVE_ROOT_FOLDER_ID=${folderId}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
