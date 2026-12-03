
export async function onRequestGet({ request, env }) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (!env.ADMIN_PASSWORD ||
      request.headers.get("Authorization") !==
      `Bearer ${env.ADMIN_PASSWORD}`) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers }
    );
  }

  const query = `
    query($accountTag: string, $since: Time!) {
      viewer {
        accounts(filter: {accountTag: $accountTag}) {
          rumPageloadEventsAdaptiveGroups(
            limit: 100
            filter: {datetime_geq: $since}
          ) {
            count
            dimensions {
              countryName
            }
          }
        }
      }
    }
  `;

  try {
    const response = await fetch(
      "https://api.cloudflare.com/client/v4/graphql",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.CF_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query,
          variables: {
            accountTag: env.CF_ACCOUNT_ID,
            since: new Date(
              Date.now() - 86400000
            ).toISOString()
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok || data.errors?.length) {
      throw new Error("Analytics API error");
    }

    return new Response(
      JSON.stringify(data),
      { headers }
    );
  } catch {
    return new Response(
      JSON.stringify({ error: "통계 조회 실패" }),
      { status: 502, headers }
    );
  }
}
