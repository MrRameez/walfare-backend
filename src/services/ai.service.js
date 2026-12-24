
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { haversineDistanceKm } from '../utils/geo.js';

const ai = env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
    })
  : null;

const GEMINI_MODEL = 'gemini-2.5-flash';

function safeString(value) {
  return String(value ?? '').trim();
}

function getDistance(criteria, donation) {
  const values = [
    criteria?.latitude,
    criteria?.longitude,
    donation?.latitude,
    donation?.longitude,
  ];

  if (values.some((value) => value === null || value === undefined || value === '')) {
    return null;
  }

  const [lat1, lon1, lat2, lon2] = values.map(Number);

  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return null;
  }

  try {
    const distance = haversineDistanceKm(lat1, lon1, lat2, lon2);
    return Number.isFinite(distance) ? distance : null;
  } catch {
    return null;
  }
}

function buildFallbackRecommendations(available = [], criteria = {}) {
  const now = Date.now();

  const scored = available.map((d) => {
    let score = 50;
    const reasons = [];

    const deadline = new Date(d.pickupDeadline).getTime();
    const hoursLeft = Number.isFinite(deadline)
      ? (deadline - now) / 3600000
      : Infinity;

    let urgencyLabel = 'Flexible';

    if (hoursLeft <= 12) {
      score += 22;
      urgencyLabel = 'High urgency';
      reasons.push(
        `pickup closes in ${Math.max(1, Math.round(Math.max(0, hoursLeft)))}h`
      );
    } else if (hoursLeft <= 36) {
      score += 12;
      urgencyLabel = 'Moderate';
      reasons.push(`pickup closes in ${Math.round(hoursLeft)}h`);
    }

    const donationCity = safeString(d.city);
    const requestedCity = safeString(criteria.city);

    if (
      requestedCity &&
      donationCity.toLowerCase() === requestedCity.toLowerCase()
    ) {
      score += 18;
      reasons.push(`located in ${donationCity}`);
    }

    const donationCategory = safeString(d.category);
    const requestedCategory = safeString(criteria.category);

    if (
      requestedCategory &&
      donationCategory.toLowerCase() === requestedCategory.toLowerCase()
    ) {
      score += 20;
      reasons.push(`matches ${donationCategory} category`);
    }

    const minQuantity = Number(criteria.minQuantity);
    const quantity = Number(d.quantity);

    if (
      criteria.minQuantity !== undefined &&
      criteria.minQuantity !== null &&
      criteria.minQuantity !== '' &&
      Number.isFinite(minQuantity) &&
      Number.isFinite(quantity) &&
      quantity >= minQuantity
    ) {
      score += 10;
      reasons.push(`covers ${minQuantity}+ units needed`);
    }

    const foodType = safeString(d.foodType);
    const dietaryPreference = safeString(criteria.dietaryPreference);

    if (
      dietaryPreference &&
      foodType.toLowerCase().includes(dietaryPreference.toLowerCase())
    ) {
      score += 12;
      reasons.push(`fits ${foodType} requirement`);
    }

    const distanceKm = getDistance(criteria, d);

    if (distanceKm !== null) {
      if (distanceKm <= 5) {
        score += 15;
        reasons.push(`${distanceKm} km away`);
      } else if (distanceKm <= 15) {
        score += 8;
        reasons.push(`${distanceKm} km away`);
      }
    }

    return {
      donationId: String(d._id),
      matchScore: Math.min(99, Math.round(score)),
      urgencyLabel,
      distanceKm,
      reason:
        reasons.length > 0
          ? `Good match: ${reasons.join(', ')}.`
          : `${quantity || 0} ${safeString(d.unit)} available in ${donationCity || 'your area'} for pickup scheduling.`,
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);

  const top = scored.slice(0, 5);

  return {
    source: 'database-fallback',
    summary: top.length
      ? `Ranked ${top.length} live donation${top.length === 1 ? '' : 's'} by location, category, quantity, and deadline urgency.`
      : 'No open donations currently match your criteria.',
    recommendations: top,
  };
}

export async function recommendDonations(available = [], criteria = {}) {
  if (!Array.isArray(available) || available.length === 0) {
    return {
      source: 'database-fallback',
      summary: 'No open donations are currently available in MongoDB.',
      recommendations: [],
    };
  }

  if (!ai) {
    return buildFallbackRecommendations(available, criteria);
  }

  try {
    const now = Date.now();

    const catalog = available.map((d) => {
      const deadline = new Date(d.pickupDeadline).getTime();

      return {
        id: String(d._id),
        title: safeString(d.title),
        category: safeString(d.category),
        foodType: safeString(d.foodType),
        quantity: Number(d.quantity) || 0,
        unit: safeString(d.unit),
        city: safeString(d.city),
        hoursUntilDeadline: Number.isFinite(deadline)
          ? Math.max(
              0,
              Math.round(((deadline - now) / 3600000) * 10) / 10
            )
          : null,
        distanceKm: getDistance(criteria, d),
        description: safeString(d.description).slice(0, 140),
      };
    });

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                receiverCriteria: criteria,
                availableDonationsCatalog: catalog,
              }),
            },
          ],
        },
      ],
      config: {
        systemInstruction:
          'You are the FoodBridge AI matching assistant. Recommend ONLY donations whose exact ID exists in the provided database catalog. Never invent donations, donors, or quantities. Prioritize pickup deadline urgency, proximity, category match, quantity coverage, and dietary fit.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            summary: {
              type: 'STRING',
            },
            recommendations: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  donationId: {
                    type: 'STRING',
                  },
                  matchScore: {
                    type: 'INTEGER',
                  },
                  urgencyLabel: {
                    type: 'STRING',
                    enum: ['High urgency', 'Moderate', 'Flexible'],
                  },
                  reason: {
                    type: 'STRING',
                  },
                },
                required: [
                  'donationId',
                  'matchScore',
                  'urgencyLabel',
                  'reason',
                ],
              },
            },
          },
          required: ['summary', 'recommendations'],
        },
      },
    });

    const outputText = response.text;

    if (!outputText) {
      return buildFallbackRecommendations(available, criteria);
    }

    const parsed = JSON.parse(outputText);

    const validIds = new Set(available.map((d) => String(d._id)));

    const recommendations = Array.isArray(parsed.recommendations)
      ? parsed.recommendations
      : [];

    const filtered = recommendations
      .filter(
        (r) =>
          r &&
          typeof r === 'object' &&
          validIds.has(String(r.donationId))
      )
      .slice(0, 5)
      .map((r) => {
        const record = available.find(
          (d) => String(d._id) === String(r.donationId)
        );

        const rawScore = Number(r.matchScore);
        const matchScore = Number.isFinite(rawScore)
          ? Math.max(1, Math.min(99, Math.round(rawScore)))
          : 75;

        const validUrgencyLabels = [
          'High urgency',
          'Moderate',
          'Flexible',
        ];

        return {
          donationId: String(r.donationId),
          matchScore,
          urgencyLabel: validUrgencyLabels.includes(r.urgencyLabel)
            ? r.urgencyLabel
            : 'Moderate',
          reason:
            safeString(r.reason) ||
            'Matches your pickup requirements.',
          distanceKm: getDistance(criteria, record),
        };
      });

    if (!filtered.length) {
      return buildFallbackRecommendations(available, criteria);
    }

    return {
      source: 'gemini-ai',
      summary:
        safeString(parsed.summary) ||
        `Matched ${filtered.length} verified donation(s) from live inventory.`,
      recommendations: filtered,
    };
  } catch (err) {
    console.warn(
      '[FoodBridge AI] Gemini recommendation fallback:',
      err.message
    );

    return buildFallbackRecommendations(available, criteria);
  }
}

function getFallbackChatReply(question, context = {}) {
  const q = safeString(question).toLowerCase();

  if (
    q.includes('safe') ||
    q.includes('temp') ||
    q.includes('hygiene') ||
    q.includes('allergen')
  ) {
    return 'Keep hot food above 60°C (140°F) and cold items below 5°C (41°F) until handoff. Package food in clean, sealed containers labeled with preparation time and major allergens.';
  }

  if (
    q.includes('donate') ||
    q.includes('donor') ||
    q.includes('post')
  ) {
    return 'Sign in as a Donor, open your Donor Dashboard, and click Create Donation. Add food title, category, quantity, city, pickup address, and deadline so verified charities can submit pickup requests.';
  }

  if (
    q.includes('request') ||
    q.includes('receiver') ||
    q.includes('find') ||
    q.includes('pickup')
  ) {
    return `There are currently ${Number(context.availableCount) || 0} open donations listed. Filter by category or city on the Donations page, open any listing, and request up to the available quantity.`;
  }

  return `FoodBridge AI connects food donors with charities in real time. Ask about posting a donation, requesting food, or food safety guidelines. (${Number(context.availableCount) || 0} live listings active.)`;
}

export async function chatAssistant(message, history = [], context = {}) {
  if (!ai) {
    return {
      source: 'database-fallback',
      reply: getFallbackChatReply(message, context),
    };
  }

  try {
    const cities = Array.isArray(context.cities)
      ? context.cities.map(safeString).filter(Boolean)
      : [];

    const categories = Array.isArray(context.categories)
      ? context.categories.map(safeString).filter(Boolean)
      : [];

    const contextText = `Live database context: ${Number(context.availableCount) || 0} available donations across ${cities.join(', ') || 'service cities'}. Categories: ${categories.join(', ') || 'Fresh Produce, Bakery, Prepared Meals, Dry Goods'}. Never invent unlisted donations.`;

    const priorTurns = Array.isArray(history)
      ? history.slice(-6).map((h) => ({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [
            {
              text: safeString(h.content).slice(0, 600),
            },
          ],
        }))
      : [];

    const contents = [
      ...priorTurns,
      {
        role: 'user',
        parts: [
          {
            text: safeString(message).slice(0, 1000),
          },
        ],
      },
    ];

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: `You are FoodBridge AI, a helpful assistant for a food donation platform. Answer concisely (2-4 short sentences or a concise bullet list) about how food donation works, how charities request food, pickup safety and hygiene, and platform steps. ${contextText}`,
      },
    });

    const reply = response.text?.trim();

    if (!reply) {
      return {
        source: 'database-fallback',
        reply: getFallbackChatReply(message, context),
      };
    }

    return {
      source: 'gemini-ai',
      reply,
    };
  } catch (err) {
    console.warn(
      '[FoodBridge AI] Gemini chat fallback:',
      err.message
    );

    return {
      source: 'database-fallback',
      reply: getFallbackChatReply(message, context),
    };
  }
}
