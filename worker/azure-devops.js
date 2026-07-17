export function getAzureDevOpsAuthHeader(env) {
  const rawAuthHeader = env.AZURE_DEVOPS_AUTH_HEADER || "";
  const trimmedAuthHeader = rawAuthHeader.trim();

  if (!trimmedAuthHeader.startsWith("Basic ")) {
    return trimmedAuthHeader;
  }

  const basicValue = trimmedAuthHeader
    .replace(/^Basic\s+/i, "")
    .replace(/\s+/g, "");

  return `Basic ${basicValue}`;
}

export async function getAzureProjects(env) {
  const response = await fetch(
    "https://dev.azure.com/devops-sdx/_apis/projects?api-version=7.1",
    {
      method: "GET",
      headers: {
        Authorization: getAzureDevOpsAuthHeader(env),
        Accept: "application/json"
      }
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message || "Azure projects alınamadı.");
  }

  return Array.isArray(data.value) ? data.value : [];
}

export async function getRecentWorkItemIdsForProject({
  env,
  projectName,
  sinceDate,
  top = 20
}) {
  const url = `https://dev.azure.com/devops-sdx/${encodeURIComponent(
    projectName
  )}/_apis/wit/wiql?api-version=7.1`;

  const query = `
    SELECT [System.Id]
    FROM WorkItems
    WHERE [System.TeamProject] = @project
    AND [System.ChangedDate] >= '${sinceDate}'
    ORDER BY [System.ChangedDate] DESC
  `;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: getAzureDevOpsAuthHeader(env),
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || `${projectName} projesinde WIQL sorgusu başarısız.`
    );
  }

  return Array.isArray(data.workItems)
    ? data.workItems.map((item) => item.id).slice(0, top)
    : [];
}

export async function getWorkItemsByIds({ env, projectName, ids }) {
  if (!ids.length) {
    return [];
  }

  const url = `https://dev.azure.com/devops-sdx/${encodeURIComponent(
    projectName
  )}/_apis/wit/workitemsbatch?api-version=7.1`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: getAzureDevOpsAuthHeader(env),
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      ids,
      fields: [
        "System.Id",
        "System.Title",
        "System.WorkItemType",
        "System.State",
        "System.CreatedDate",
        "System.ChangedDate",
        "Microsoft.VSTS.Scheduling.StoryPoints",
        "Microsoft.VSTS.Scheduling.Effort",
        "Microsoft.VSTS.Scheduling.Size"
      ],
      errorPolicy: "Omit"
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || `${projectName} projesinde work item detayları alınamadı.`
    );
  }

  return Array.isArray(data.value) ? data.value : [];
}

export function getDateMonthsAgo(monthCount) {
  const date = new Date();
  date.setMonth(date.getMonth() - monthCount);
  return date.toISOString().slice(0, 10);
}
