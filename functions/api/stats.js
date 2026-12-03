
export async function onRequestGet({ request, env }) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const reply = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });

  if (!env.ADMIN_PASSWORD ||
      request.headers.get("Authorization") !==
      `Bearer ${env.ADMIN_PASSWORD}`) {
    return reply({ error: "Unauthorized" }, 401);
  }

  const now = Date.now();
  const day = 86400000;
  const offset = 9 * 3600000;
  const midnight =
    Math.floor((now + offset) / day) * day - offset;

  const query = `
    query($accountTag: string, $since: Time!, $until: Time!) {
      viewer {
        accounts(filter: {accountTag: $accountTag}) {
          rumPageloadEventsAdaptiveGroups(
            limit: 250
            filter: {
              datetime_geq: $since
              datetime_lt: $until
              siteHostname: "koreaveloa.pages.dev"
            }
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

  async function getStats(start, end) {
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
            since: new Date(start).toISOString(),
            until: new Date(end).toISOString()
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok || data.errors?.length) {
      throw new Error("Analytics API error");
    }

    const rows =
      data.data.viewer.accounts[0]
        .rumPageloadEventsAdaptiveGroups;

    return {
      total: rows.reduce((sum, row) => sum + row.count, 0),
      rows
    };
  }

  try {
    const [today, yesterday, monthly, recent] =
      await Promise.allSettled([
        getStats(midnight, now),
        getStats(midnight - day, midnight),
        getStats(now - 30 * day, now),
        getStats(now - day, now)
      ]);

    const total = result =>
      result.status === "fulfilled"
        ? result.value.total : null;

    if (recent.status !== "fulfilled") {
      return reply({ error: "통계 조회 실패" }, 502);
    }

    return reply({
      today: total(today),
      yesterday: total(yesterday),
      monthly: total(monthly),
      views: recent.value.total,
      countries: recent.value.rows,
      data: {
        viewer: {
          accounts: [{
            rumPageloadEventsAdaptiveGroups:
              recent.value.rows
          }]
        }
      }
    });

  } catch {
    return reply({ error: "통계 조회 실패" }, 502);
  }
}
