import { getCricketFeed, getCricketMatchDetail } from "../../server/cricketService.js";

const CORS_HEADERS = {
  "Content-Type": "application/json",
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
    const pathMatchId = rawPath
      .replace(/^\/\.netlify\/functions\/cricket\/?/, "")
      .replace(/^\/api\/cricket\/?/, "")
      .trim();
    const matchId = pathMatchId || (event.queryStringParameters?.id ?? "").trim();

    if (matchId) {
      const detail = await getCricketMatchDetail(matchId);
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(detail),
      };
    }

    const forceRefresh = event.queryStringParameters?.refresh === "1";
    const feed = await getCricketFeed({ forceRefresh });

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify(feed),
    };
  } catch (error) {
    console.error("Netlify Cricket Function Error:", error);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: error?.message || "Failed to fetch cricket scores" }),
    };
  }
};
