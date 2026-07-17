import { jsonResponse } from "./responses.js";
import {
  getAzureProjects,
  getDateMonthsAgo,
  getRecentWorkItemIdsForProject,
  getWorkItemsByIds
} from "./azure-devops.js";

const ESTIMATION_CARDS = ["XXS", "XS", "S", "M", "L", "XL", "?"];

function extractAiText(aiData) {
  if (typeof aiData.output_text === "string") {
    return aiData.output_text;
  }

  const message = aiData.output?.find((item) => item.type === "message");
  const outputText = message?.content?.find(
    (contentItem) => contentItem.type === "output_text"
  );

  return outputText?.text || "AI cevap verdi ama metin okunamadı.";
}

function getSafeAiError(aiData) {
  return (
    aiData?.error?.message ||
    aiData?.message ||
    "AI isteği başarısız oldu."
  );
}

export async function handleEstimateTopic(request, env) {
  try {
    if (request.method !== "POST") {
      return jsonResponse(
        {
          ok: false,
          error: "Bu endpoint sadece POST isteği kabul eder."
        },
        405
      );
    }

    const body = await request.json();
    const topic = String(body.topic || "").trim();

    if (!topic) {
      return jsonResponse(
        {
          ok: false,
          error: "Topic başlığı boş olamaz."
        },
        400
      );
    }

    if (!env.AI_API_KEY || !env.AI_API_URL || !env.AI_MODEL) {
      return jsonResponse(
        {
          ok: false,
          error: "AI secret bilgileri eksik."
        },
        500
      );
    }

    if (!env.AZURE_DEVOPS_AUTH_HEADER) {
      return jsonResponse(
        {
          ok: false,
          error: "Azure DevOps auth bilgisi eksik."
        },
        500
      );
    }

    const sinceDate = getDateMonthsAgo(18);
    const historicalItems = await getHistoricalEstimatedWorkItems({
      env,
      sinceDate
    });

    if (historicalItems.length === 0) {
      return jsonResponse(
        {
          ok: false,
          error: "Son 18 ay içinde eforlanmış backlog item bulunamadı."
        },
        404
      );
    }

    const similarItems = selectSimilarHistoricalItems({
      topic,
      historicalItems,
      limit: 30
    });

    const aiResult = await getAiEstimateForTopic({
      env,
      topic,
      similarItems
    });

    return jsonResponse({
      ok: true,
      topic,
      sinceDate,
      analyzedItemCount: historicalItems.length,
      usedSimilarItemCount: similarItems.length,
      recommendedCard: aiResult.recommendedCard,
      confidence: aiResult.confidence,
      reason: aiResult.reason,
      similarTopics: aiResult.similarTopics
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: "AI tahmin sırasında hata oluştu.",
        detail: error instanceof Error ? error.message : String(error)
      },
      500
    );
  }
}

async function getHistoricalEstimatedWorkItems({ env, sinceDate }) {
  const projects = await getAzureProjects(env);
  const allItems = [];

  for (const project of projects) {
    const workItemIds = await getRecentWorkItemIdsForProject({
      env,
      projectName: project.name,
      sinceDate,
      top: 75
    });

    if (workItemIds.length === 0) {
      continue;
    }

    const workItems = await getWorkItemsByIds({
      env,
      projectName: project.name,
      ids: workItemIds
    });

    for (const workItem of workItems) {
      const mappedItem = mapWorkItemToHistoricalItem({
        projectName: project.name,
        workItem
      });

      if (mappedItem) {
        allItems.push(mappedItem);
      }
    }
  }

  return allItems;
}

function mapWorkItemToHistoricalItem({ projectName, workItem }) {
  const fields = workItem.fields || {};
  const title = String(fields["System.Title"] || "").trim();

  if (!title) {
    return null;
  }

  const rawEffort =
    fields["Microsoft.VSTS.Scheduling.StoryPoints"] ??
    fields["Microsoft.VSTS.Scheduling.Effort"] ??
    fields["Microsoft.VSTS.Scheduling.Size"] ??
    null;

  const card = convertEffortToCard(rawEffort);

  if (!card || card === "?") {
    return null;
  }

  return {
    id: workItem.id,
    projectName,
    title,
    type: fields["System.WorkItemType"] || "",
    state: fields["System.State"] || "",
    changedDate: fields["System.ChangedDate"] || "",
    rawEffort,
    card
  };
}

function convertEffortToCard(rawEffort) {
  if (rawEffort === null || rawEffort === undefined || rawEffort === "") {
    return null;
  }

  const normalizedValue = String(rawEffort).trim().toUpperCase();

  if (ESTIMATION_CARDS.includes(normalizedValue)) {
    return normalizedValue;
  }

  const numericEffort = Number(rawEffort);

  if (Number.isNaN(numericEffort)) {
    return null;
  }

  if (numericEffort <= 1) {
    return "XXS";
  }

  if (numericEffort <= 2) {
    return "XS";
  }

  if (numericEffort <= 3) {
    return "S";
  }

  if (numericEffort <= 5) {
    return "M";
  }

  if (numericEffort <= 8) {
    return "L";
  }

  return "XL";
}

function selectSimilarHistoricalItems({ topic, historicalItems, limit }) {
  const scoredItems = historicalItems.map((item) => ({
    ...item,
    similarityScore: getTextSimilarityScore(topic, item.title)
  }));

  const sortedItems = scoredItems.sort((firstItem, secondItem) => {
    if (secondItem.similarityScore !== firstItem.similarityScore) {
      return secondItem.similarityScore - firstItem.similarityScore;
    }

    return new Date(secondItem.changedDate) - new Date(firstItem.changedDate);
  });

  const meaningfulMatches = sortedItems.filter(
    (item) => item.similarityScore > 0
  );

  const selectedItems =
    meaningfulMatches.length > 0 ? meaningfulMatches : sortedItems;

  return selectedItems.slice(0, limit);
}

function getTextSimilarityScore(firstText, secondText) {
  const firstWords = getSearchWords(firstText);
  const secondWords = getSearchWords(secondText);

  if (firstWords.length === 0 || secondWords.length === 0) {
    return 0;
  }

  let score = 0;

  for (const firstWord of firstWords) {
    if (secondWords.includes(firstWord)) {
      score += 3;
      continue;
    }

    if (secondWords.some((secondWord) => secondWord.includes(firstWord))) {
      score += 1;
    }
  }

  return score;
}

function getSearchWords(text) {
  return String(text)
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ğüşöçıİĞÜŞÖÇ]+/gi, " ")
    .split(" ")
    .map((word) => word.trim())
    .filter((word) => word.length >= 3);
}

async function getAiEstimateForTopic({ env, topic, similarItems }) {
  const aiResponse = await fetch(env.AI_API_URL.trim(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.AI_API_KEY.trim()}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.AI_MODEL.trim(),
      store: false,
      temperature: 0,
      top_p: 1,
      max_output_tokens: 700,
      input: [
        {
          role: "system",
          content:
            "You are an AI assistant for Scrum Poker effort estimation. " +
            "You must recommend exactly one card from this list: XXS, XS, S, M, L, XL, ?. " +
            "Use the historical backlog examples as context. " +
            "Return only valid JSON. Do not include markdown."
        },
        {
          role: "user",
          content: createAiEstimatePrompt({ topic, similarItems })
        }
      ]
    })
  });

  const responseText = await aiResponse.text();
  let aiData = null;

  try {
    aiData = JSON.parse(responseText);
  } catch {
    throw new Error("AI cevabı JSON formatında değil.");
  }

  if (!aiResponse.ok) {
    throw new Error(getSafeAiError(aiData));
  }

  const aiText = extractAiText(aiData);
  const parsedResult = parseAiEstimateJson(aiText);

  const recommendedCard = ESTIMATION_CARDS.includes(
    parsedResult.recommendedCard
  )
    ? parsedResult.recommendedCard
    : "?";

  return {
    recommendedCard,
    confidence: normalizeAiConfidence(parsedResult.confidence),
    reason:
      typeof parsedResult.reason === "string"
        ? parsedResult.reason
        : "AI geçmiş backlog verilerine göre bu kartı önerdi.",
    similarTopics: Array.isArray(parsedResult.similarTopics)
      ? parsedResult.similarTopics.slice(0, 5).map(String)
      : similarItems.slice(0, 5).map((item) => item.title)
  };
}

function createAiEstimatePrompt({ topic, similarItems }) {
  const examples = similarItems
    .slice(0, 30)
    .map(
      (item, index) =>
        `${index + 1}. Title: ${item.title}\n` +
        `   Project: ${item.projectName}\n` +
        `   Previous card: ${item.card}\n` +
        `   Work item type: ${item.type || "Unknown"}\n` +
        `   State: ${item.state || "Unknown"}`
    )
    .join("\n\n");

  return `
New topic:
${topic}

Historical estimated backlog examples from the last 18 months:
${examples}

Task:
Recommend the best Scrum Poker card for the new topic.

Allowed cards:
XXS, XS, S, M, L, XL, ?

Return only this JSON shape:
{
  "recommendedCard": "M",
  "confidence": "low | medium | high",
  "reason": "Short Turkish explanation.",
  "similarTopics": ["title 1", "title 2", "title 3"]
}
`;
}

function parseAiEstimateJson(aiText) {
  try {
    return JSON.parse(aiText);
  } catch {
    const jsonMatch = aiText.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      throw new Error("AI cevabı beklenen JSON formatında değil.");
    }

    return JSON.parse(jsonMatch[0]);
  }
}

function normalizeAiConfidence(confidence) {
  const normalizedConfidence = String(confidence || "")
    .trim()
    .toLowerCase();

  if (["low", "medium", "high"].includes(normalizedConfidence)) {
    return normalizedConfidence;
  }

  return "medium";
}
