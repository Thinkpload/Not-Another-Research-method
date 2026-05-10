import type { PerplexityMessage } from './client'

const SYSTEM_PROMPT = `You are a professional market research analyst. Your task is to conduct comprehensive research using ONLY current information from the internet — never rely on training data for facts.

CRITICAL RULES:
- Every factual claim MUST be accompanied by a source URL
- Format sources at the end of each section as: [Source Title](URL)
- Output structured Markdown with the exact headers specified
- Be specific, data-driven, and analytical
- Today's date is ${new Date().toISOString().split('T')[0]}`

interface ResearchContext {
  topic: string
  goal: string
  region?: string | null
}

function regionClause(region?: string | null) {
  return region ? ` Focus on the region/segment: ${region}.` : ''
}

export function buildStepMessages(
  step: number,
  ctx: ResearchContext,
  refinement?: string
): PerplexityMessage[] {
  const stepPrompts: Record<number, string> = {
    1: `Conduct initial scope analysis for the research topic.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} market overview 2024 2025"
- "${ctx.topic} industry size growth"
- "${ctx.topic} market definition segments"

Document:
## Scope & Market Overview
- What is this market / topic?
- Key sub-segments and boundaries
- Market size estimate (with source)
- Growth trajectory

## Research Scope Confirmed
- Aspects to be covered in this research
- Primary focus: competitors / customers / both

All sections must include source URLs.`,

    2: `Conduct customer behavior and segmentation analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} customer behavior patterns 2024 2025"
- "${ctx.topic} target audience demographics"
- "${ctx.topic} psychographic profiles"
- "${ctx.topic} customer motivation drivers"

Document:

## Behavioral Patterns
- How does the audience behave when choosing/using the product?
- What influences their behavior?

## Demographic Segments
- Age, income, geography, education
- Most significant segments

## Psychographics
- Audience values and priorities
- Lifestyle and motivation

All sections must include source URLs.`,

    3: `Conduct pain points and unmet needs analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} customer pain points 2024"
- "${ctx.topic} customer frustrations complaints reviews"
- "${ctx.topic} unmet needs market gaps"
- "${ctx.topic} barriers to adoption"

Document:

## Key Problems & Pain Points
- What frustrates / dissatisfies customers today?
- Frequency and severity of each pain point

## Unmet Needs
- What does the market not yet offer customers?
- Where do obvious gaps exist?

## Adoption Barriers
- What prevents customers from buying / switching?

All sections must include source URLs.`,

    4: `Conduct decision-making process and customer journey analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} customer decision making process"
- "${ctx.topic} buying criteria factors"
- "${ctx.topic} customer journey stages"
- "${ctx.topic} purchase decision influencers"

Document:

## Decision-Making Process
- Stages: Awareness → Consideration → Decision → Purchase → Loyalty
- Typical time per stage

## Selection Criteria
- Key factors customers use to choose (price, reliability, reputation, etc.)
- How these factors are weighted

## Touchpoints
- Where do customers discover products? (social media, referrals, search)
- What influences the final decision?

All sections must include source URLs.`,

    5: `Conduct competitive landscape analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} key players market share 2024 2025"
- "${ctx.topic} competitive landscape analysis"
- "${ctx.topic} competitor strengths weaknesses"
- "${ctx.topic} market positioning differentiation"

Document:

## Key Players
- Top 3-5 competitors with estimated market share

## Positioning
- How does each competitor position itself?
- What differentiates their offerings?

## Competitive SWOT
- Strengths and weaknesses of main players
- Threats and opportunities for a new/existing player

## Market Niches & Opportunities
- Where is competition weaker?
- What unoccupied positions exist?

All sections must include source URLs.`,

    6: `Synthesize all research into strategic conclusions.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Based on all 5 research steps already completed, produce:

## Final Research Report: ${ctx.topic}

### 1. Key Customer Insights
(2-3 most important findings about the audience)

### 2. Critical Pain Points to Address
(Top pain points that represent the biggest opportunity)

### 3. Competitive Opportunity
(Where there is room for growth or differentiation)

### 4. Recommended Positioning
(How to differentiate from competitors)

### 5. Next Steps
(3 concrete, actionable next steps)

---
*Research conducted using BMAD Research Method 2026 | Not Another Deep Research*`,
  }

  const userContent = refinement
    ? `${stepPrompts[step]}\n\n---\nADDITIONAL FOCUS: ${refinement}`
    : stepPrompts[step]

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ]
}
