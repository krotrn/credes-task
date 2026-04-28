import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { decrypt } from "../../lib/crypto.js";
import { ApiError } from "../../lib/errors.js";

async function getAccount(userId: string, platform: string) {
  const account = await prisma.socialAccount.findUnique({
    where: { userId_platform: { userId, platform } },
  });
  if (!account) {
    throw new ApiError(
      400,
      "MISSING_ACCOUNT",
      `No ${platform} account connected`,
    );
  }
  return {
    accessToken: decrypt(account.accessTokenEnc),
    refreshToken: account.refreshTokenEnc
      ? decrypt(account.refreshTokenEnc)
      : null,
    handle: account.handle,
  };
}

async function assertOk(
  res: Response,
  code: string,
  message: string,
): Promise<void> {
  if (res.ok) return;
  const text = await res.text();
  const detail = text ? `: ${text.slice(0, 500)}` : "";
  throw new ApiError(502, code, `${message}${detail}`);
}

export async function publishTwitter(userId: string, content: string) {
  const account = await getAccount(userId, "twitter");
  const res = await fetch("https://api.twitter.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: content }),
  });
  await assertOk(res, "TWITTER_PUBLISH_FAILED", "Twitter publish failed");
  return res.json();
}

async function resolveLinkedInAuthor(
  userId: string,
  token: string,
  handle: string | null,
) {
  if (handle && handle.startsWith("urn:li:")) {
    return handle;
  }

  const res = await fetch("https://api.linkedin.com/v2/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  await assertOk(res, "LINKEDIN_ME_FAILED", "LinkedIn profile lookup failed");
  const data = (await res.json()) as { id?: string };
  if (!data.id) {
    throw new ApiError(
      502,
      "LINKEDIN_ME_FAILED",
      "LinkedIn profile missing id",
    );
  }
  const author = `urn:li:person:${data.id}`;
  await prisma.socialAccount.update({
    where: { userId_platform: { userId, platform: "linkedin" } },
    data: { handle: author },
  });
  return author;
}

export async function publishLinkedIn(userId: string, content: string) {
  const account = await getAccount(userId, "linkedin");
  const author = await resolveLinkedInAuthor(
    userId,
    account.accessToken,
    account.handle,
  );

  const payload = {
    author,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: content },
        shareMediaCategory: "NONE",
      },
    },
    visibility: {
      "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
    },
  };

  const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify(payload),
  });
  await assertOk(res, "LINKEDIN_PUBLISH_FAILED", "LinkedIn publish failed");
  return res.json().catch(() => ({}));
}

export async function publishInstagram(userId: string, content: string) {
  const account = await getAccount(userId, "instagram");
  const igUserId = account.handle;
  if (!igUserId) {
    throw new ApiError(
      400,
      "INSTAGRAM_USER_ID_REQUIRED",
      "Instagram handle must be the IG user id",
    );
  }
  if (!env.INSTAGRAM_DEFAULT_IMAGE_URL) {
    throw new ApiError(
      400,
      "INSTAGRAM_IMAGE_REQUIRED",
      "Set INSTAGRAM_DEFAULT_IMAGE_URL to publish Instagram posts",
    );
  }

  const createRes = await fetch(
    `https://graph.facebook.com/v20.0/${igUserId}/media`,
    {
      method: "POST",
      body: new URLSearchParams({
        image_url: env.INSTAGRAM_DEFAULT_IMAGE_URL,
        caption: content,
        access_token: account.accessToken,
      }),
    },
  );
  await assertOk(
    createRes,
    "INSTAGRAM_MEDIA_FAILED",
    "Instagram media creation failed",
  );
  const createData = (await createRes.json()) as { id?: string };
  if (!createData.id) {
    throw new ApiError(
      502,
      "INSTAGRAM_MEDIA_FAILED",
      "Instagram media creation missing id",
    );
  }

  const publishRes = await fetch(
    `https://graph.facebook.com/v20.0/${igUserId}/media_publish`,
    {
      method: "POST",
      body: new URLSearchParams({
        creation_id: createData.id,
        access_token: account.accessToken,
      }),
    },
  );
  await assertOk(
    publishRes,
    "INSTAGRAM_PUBLISH_FAILED",
    "Instagram publish failed",
  );
  return publishRes.json();
}

export async function publishThreads(userId: string, content: string) {
  const account = await getAccount(userId, "threads");
  const threadsUserId = account.handle;
  if (!threadsUserId) {
    throw new ApiError(
      400,
      "THREADS_USER_ID_REQUIRED",
      "Threads handle must be the Threads user id",
    );
  }

  const createRes = await fetch(
    `https://graph.facebook.com/v20.0/${threadsUserId}/threads`,
    {
      method: "POST",
      body: new URLSearchParams({
        media_type: "TEXT",
        text: content,
        access_token: account.accessToken,
      }),
    },
  );
  await assertOk(
    createRes,
    "THREADS_MEDIA_FAILED",
    "Threads media creation failed",
  );
  const createData = (await createRes.json()) as { id?: string };
  if (!createData.id) {
    throw new ApiError(
      502,
      "THREADS_MEDIA_FAILED",
      "Threads media creation missing id",
    );
  }

  const publishRes = await fetch(
    `https://graph.facebook.com/v20.0/${threadsUserId}/threads_publish`,
    {
      method: "POST",
      body: new URLSearchParams({
        creation_id: createData.id,
        access_token: account.accessToken,
      }),
    },
  );
  await assertOk(
    publishRes,
    "THREADS_PUBLISH_FAILED",
    "Threads publish failed",
  );
  return publishRes.json();
}
