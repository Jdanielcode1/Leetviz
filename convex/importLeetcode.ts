"use node";

import Anthropic from "@anthropic-ai/sdk";
import { v } from "convex/values";
import { action } from "./_generated/server";

const anthropic = new Anthropic();

const PARSING_PROMPT = `You are a LeetCode problem parser. Given scraped markdown from a LeetCode problem page, extract the problem details and return ONLY valid JSON (no markdown, no code blocks, no explanation).

Return this exact structure:
{
  "number": "problem number as string (e.g., '41')",
  "title": "problem title without the number (e.g., 'First Missing Positive')",
  "slug": "url-friendly-slug (e.g., 'first-missing-positive')",
  "difficulty": "easy" | "medium" | "hard" (lowercase only),
  "description": "full problem description as clean markdown",
  "examples": [
    {
      "input": "the input line from example (e.g., 'nums = [1,2,0]')",
      "output": "the output value (e.g., '3')",
      "explanation": "explanation if provided, or empty string"
    }
  ],
  "constraints": ["constraint 1", "constraint 2"],
  "tags": ["Tag1", "Tag2"],
  "category": "primary category (first tag)"
}

Parsing Rules:
1. Problem number: Extract from pattern like "[41. First Missing Positive]" or "41. First Missing Positive"
2. Title: The problem name without the number prefix
3. Slug: Convert title to lowercase kebab-case (e.g., "First Missing Positive" → "first-missing-positive")
4. Difficulty: Look for "Easy", "Medium", or "Hard" near the title - must return lowercase
5. Description: The main problem text explaining what to solve. Clean up any markdown artifacts.
6. Examples: Parse each "Example N:" section. Extract Input, Output, and Explanation lines.
7. Constraints: List items after "Constraints:" - remove backticks and clean up formatting
8. Tags: Extract from topic links like "[Array](https://leetcode.com/tag/array/)" → "Array"
9. Category: Use the first tag as the category

Important:
- Return ONLY the JSON object, nothing else
- All string values must be properly escaped for JSON
- If a field cannot be found, use reasonable defaults (empty string, empty array)`;

export const importFromLeetcode = action({
  args: {
    url: v.string(),
  },
  returns: v.object({
    number: v.string(),
    title: v.string(),
    slug: v.string(),
    difficulty: v.union(
      v.literal("easy"),
      v.literal("medium"),
      v.literal("hard")
    ),
    description: v.string(),
    examples: v.array(
      v.object({
        input: v.string(),
        output: v.string(),
        explanation: v.optional(v.string()),
      })
    ),
    constraints: v.array(v.string()),
    tags: v.array(v.string()),
    category: v.string(),
  }),
  handler: async (_, args) => {
    // Validate URL
    if (!args.url.includes("leetcode.com/problems/")) {
      throw new Error(
        "Invalid URL. Please provide a LeetCode problem URL (e.g., https://leetcode.com/problems/two-sum/)"
      );
    }

    // Get Firecrawl API key
    const firecrawlApiKey = process.env.FIRECRAWL_API_KEY;
    if (!firecrawlApiKey) {
      throw new Error(
        "FIRECRAWL_API_KEY is not configured. Please add it to your Convex environment variables."
      );
    }

    // 1. Call Firecrawl API to scrape the LeetCode page
    const firecrawlResponse = await fetch(
      "https://api.firecrawl.dev/v1/scrape",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${firecrawlApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: args.url,
          formats: ["markdown"],
        }),
      }
    );

    if (!firecrawlResponse.ok) {
      const errorText = await firecrawlResponse.text();
      throw new Error(`Firecrawl API error: ${firecrawlResponse.status} - ${errorText}`);
    }

    const firecrawlData = await firecrawlResponse.json();

    if (!firecrawlData.success || !firecrawlData.data?.markdown) {
      throw new Error(
        "Failed to scrape LeetCode page. The page might be protected or the URL is invalid."
      );
    }

    const markdown = firecrawlData.data.markdown;

    // 2. Use Claude to parse the scraped markdown
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: PARSING_PROMPT,
      messages: [
        {
          role: "user",
          content: `Parse this LeetCode problem page and extract the problem details:\n\n${markdown}`,
        },
      ],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new Error("Unexpected response type from Claude");
    }

    // 3. Parse Claude's response
    let parsed;
    try {
      // Remove any markdown code blocks if present
      let jsonText = content.text.trim();
      if (jsonText.startsWith("```")) {
        jsonText = jsonText
          .replace(/^```(?:json)?\n?/, "")
          .replace(/\n?```$/, "");
      }
      parsed = JSON.parse(jsonText);
    } catch (parseError) {
      console.error("Failed to parse Claude response:", content.text);
      throw new Error(
        "Failed to parse the scraped content. Please try again or enter the problem details manually."
      );
    }

    // 4. Validate and return the parsed data
    return {
      number: String(parsed.number || ""),
      title: String(parsed.title || ""),
      slug: String(parsed.slug || ""),
      difficulty: validateDifficulty(parsed.difficulty),
      description: String(parsed.description || ""),
      examples: Array.isArray(parsed.examples)
        ? parsed.examples.map(
            (ex: { input?: string; output?: string; explanation?: string }) => ({
              input: String(ex.input || ""),
              output: String(ex.output || ""),
              explanation: ex.explanation ? String(ex.explanation) : undefined,
            })
          )
        : [],
      constraints: Array.isArray(parsed.constraints)
        ? parsed.constraints.map((c: unknown) => String(c))
        : [],
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.map((t: unknown) => String(t))
        : [],
      category: String(parsed.category || parsed.tags?.[0] || "Array"),
    };
  },
});

function validateDifficulty(
  difficulty: unknown
): "easy" | "medium" | "hard" {
  const d = String(difficulty).toLowerCase();
  if (d === "easy" || d === "medium" || d === "hard") {
    return d;
  }
  return "medium"; // Default to medium if not recognized
}

const SOLUTION_PARSING_PROMPT = `You are a LeetCode solution code extractor. Given scraped markdown from a LeetCode solution page, extract ONLY the solution code.

Return this exact structure:
{
  "code": "the complete solution code",
  "language": "python" | "javascript" | "typescript" | "java" | "cpp"
}

Parsing Rules:
1. Find the main code block (usually marked with \`\`\`python or similar)
2. Extract the COMPLETE code, preserving exact indentation
3. Detect language from the code block marker (e.g., \`\`\`python → "python")
4. If multiple code blocks exist, use the largest/most complete one
5. Keep the code as-is, including any class Solution wrapper

Important:
- Return ONLY the JSON object, nothing else
- Code must be properly escaped for JSON (newlines as \\n, quotes escaped, etc.)
- Language must be lowercase`;

export const importSolutionFromLeetcode = action({
  args: {
    url: v.string(),
  },
  returns: v.object({
    code: v.string(),
    language: v.string(),
  }),
  handler: async (_, args) => {
    // Validate URL - must be a solution page
    if (!args.url.includes("/solutions/")) {
      throw new Error(
        "Invalid URL. Please provide a LeetCode solution URL (e.g., https://leetcode.com/problems/two-sum/solutions/...)"
      );
    }

    // Get Firecrawl API key
    const firecrawlApiKey = process.env.FIRECRAWL_API_KEY;
    if (!firecrawlApiKey) {
      throw new Error(
        "FIRECRAWL_API_KEY is not configured. Please add it to your Convex environment variables."
      );
    }

    // 1. Call Firecrawl API to scrape the LeetCode solution page
    const firecrawlResponse = await fetch(
      "https://api.firecrawl.dev/v1/scrape",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${firecrawlApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: args.url,
          formats: ["markdown"],
        }),
      }
    );

    if (!firecrawlResponse.ok) {
      const errorText = await firecrawlResponse.text();
      throw new Error(
        `Firecrawl API error: ${firecrawlResponse.status} - ${errorText}`
      );
    }

    const firecrawlData = await firecrawlResponse.json();

    if (!firecrawlData.success || !firecrawlData.data?.markdown) {
      throw new Error(
        "Failed to scrape LeetCode solution page. The page might be protected or the URL is invalid."
      );
    }

    const markdown = firecrawlData.data.markdown;

    // 2. Use Claude to parse the scraped markdown
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: SOLUTION_PARSING_PROMPT,
      messages: [
        {
          role: "user",
          content: `Extract the solution code from this LeetCode solution page:\n\n${markdown}`,
        },
      ],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new Error("Unexpected response type from Claude");
    }

    // 3. Parse Claude's response
    let parsed;
    try {
      // Remove any markdown code blocks if present
      let jsonText = content.text.trim();
      if (jsonText.startsWith("```")) {
        jsonText = jsonText
          .replace(/^```(?:json)?\n?/, "")
          .replace(/\n?```$/, "");
      }
      parsed = JSON.parse(jsonText);
    } catch (parseError) {
      console.error("Failed to parse Claude response:", content.text);
      throw new Error(
        "Failed to extract the solution code. Please try again or enter the code manually."
      );
    }

    // 4. Validate and return the parsed data
    const language = validateLanguage(parsed.language);

    return {
      code: String(parsed.code || ""),
      language,
    };
  },
});

function validateLanguage(language: unknown): string {
  const lang = String(language).toLowerCase();
  const validLanguages = ["python", "javascript", "typescript", "java", "cpp"];
  if (validLanguages.includes(lang)) {
    return lang;
  }
  return "python"; // Default to python if not recognized
}
