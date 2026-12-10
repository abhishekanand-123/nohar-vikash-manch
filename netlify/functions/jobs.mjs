import { getJobDetail, getJobsFeed } from "../../server/jobsService.js";

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store, max-age=0",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const rawPath = event.path || "";
    const pathJobId = rawPath
      .replace(/^\/\.netlify\/functions\/jobs\/?/, "")
      .replace(/^\/api\/jobs\/?/, "")
      .trim();
    const jobId = decodeURIComponent(pathJobId || (event.queryStringParameters?.id ?? "").trim());
    const targetUrl = (event.queryStringParameters?.url ?? "").trim();

    if (jobId) {
      const detail = await getJobDetail(jobId, targetUrl);
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(detail),
      };
    }

    const forceRefresh = event.queryStringParameters?.refresh === "1";
    const feed = await getJobsFeed({ forceRefresh });

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify(feed),
    };
  } catch (error) {
    console.error("Netlify Jobs Function Error:", error);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: error?.message || "Failed to fetch Sarkari Jobs data" }),
    };
  }
};
