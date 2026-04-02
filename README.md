# LeetViz

**Interactive algorithm visualization for LeetCode problems.** Step through algorithm execution visually, understand each operation, and build intuition for common coding patterns.

![Tech Stack](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=white)
![Convex](https://img.shields.io/badge/Convex-FF6B6B?logo=convex&logoColor=white)
![Claude AI](https://img.shields.io/badge/Claude_AI-D4A574?logo=anthropic&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-F38020?logo=cloudflare&logoColor=white)

---

## What It Does

LeetViz turns algorithm code into interactive, step-by-step visualizations. Instead of mentally tracing through loops and conditionals, you can watch the algorithm execute with real-time variable tracking, line-by-line highlighting, and explanations of *why* each step matters.

**Two ways to use it:**

1. **Pre-built Visualizations** - Browse 27+ curated LeetCode problems with hand-tuned, interactive visualizations
2. **Custom Visualizations** - Paste your own algorithm code and let Claude AI generate a step-by-step visual walkthrough

---

## Features

### Step-by-Step Algorithm Execution
- Line-by-line code highlighting synchronized with visualization state
- Variable state tracking at every step
- Algorithm insights explaining the "why" behind each operation
- Progress bar and step navigation (prev / next / reset)

### Interactive Visualizations
- **Arrays** with pointer tracking and cell highlighting
- **Linked Lists** with node-by-node traversal
- **Matrices** with 2D grid highlighting
- **Stacks** with push/pop animations
- **Hash Maps** with key-value pair display
- **Trees** with recursive traversal paths
- **Sandpack-powered React components** for rich, custom visual animations

### AI-Powered Generation
- Submit any algorithm code (Python, JavaScript, TypeScript)
- Claude API analyzes execution and generates step-by-step traces
- Generates self-contained React visualization components
- Auto-fix for visualization errors via AI

### 27+ Pre-built Problems
Covering key data structures and techniques:

| Category | Problems |
|----------|----------|
| **Arrays & Sorting** | Two Sum, Three Sum, Container With Most Water, Merge Sorted Array, Rotate Image, Remove Duplicates II |
| **Linked Lists** | Add Two Numbers, Browser History, Flatten Multilevel List |
| **Stacks & Queues** | Decode String, Basic Calculator II, Ordered Stream |
| **Hash Tables** | Subarray Sum Equals K, Top K Frequent Words, Randomized Set, Underground System |
| **Trees** | Validate BST, Magic Dictionary |
| **Graph/BFS** | Shortest Path in Binary Matrix, Rotting Oranges |
| **Misc** | FizzBuzz, LRU Cache, Longest Common Prefix, Reverse Integer, Single Element in Sorted Array, Fruit Into Baskets, Add Binary |

### Admin Panel
- Create and manage curated problems
- Import problems and solutions directly from LeetCode URLs
- Generate visualizations per test case
- Publish/unpublish problems

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | TanStack Start + TanStack Router (file-based routing) |
| **UI** | React 19, TailwindCSS 4 |
| **Data** | TanStack Query + Convex (real-time database & serverless functions) |
| **AI** | Claude API via `@anthropic-ai/sdk` |
| **Visualizations** | Sandpack (CodeSandbox) for embedded React components |
| **Deployment** | Cloudflare Workers via Vite + Wrangler |
| **Build** | Vite 7, TypeScript 5.9 |

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Convex](https://convex.dev) account
- An [Anthropic API key](https://console.anthropic.com)

### Installation

```bash
git clone https://github.com/jdanielcode1/leetviz.git
cd leetviz
npm install
```

### Configuration

1. Create a `.env.local` file in the project root:

```env
VITE_CONVEX_URL=<your-convex-deployment-url>
```

2. Set these environment variables in your [Convex dashboard](https://dashboard.convex.dev):

```
ANTHROPIC_API_KEY=<your-anthropic-api-key>
FIRECRAWL_API_KEY=<your-firecrawl-api-key>   # optional, for LeetCode import
```

### Development

```bash
npm run dev          # Start Convex + Vite dev servers (port 3000)
npm run dev:web      # Vite dev server only
npm run dev:convex   # Convex dev server only
```

### Build & Deploy

```bash
npm run build        # Production build
npm run deploy       # Build and deploy to Cloudflare Workers
npm run lint         # TypeScript check + ESLint
npm run format       # Prettier format
```

---

## Project Structure

```
src/
  routes/
    index.tsx              # Home page with featured problems
    create.tsx             # Custom visualization generator
    gallery.tsx            # Browse user-generated visualizations
    problem-list.tsx       # Browse curated problems
    viz/$id.tsx            # View a generated visualization
    p/$slug.tsx            # Dynamic problem view (database-backed)
    problems/              # 27+ pre-built problem visualizations
    admin/                 # Admin panel for problem management
  components/
    ProblemLayout.tsx      # 3-column resizable layout
    SandpackVisualization.tsx  # Embedded React sandbox renderer
    visualizations/        # Array, LinkedList, Matrix, Stack, HashMap renderers
  types/
    problem.ts             # TypeScript interfaces

convex/
  schema.ts                # Database tables (visualizations, problems)
  problems.ts              # Problem CRUD queries & mutations
  visualizations.ts        # User visualization queries & mutations
  generateVisualizationCode.ts   # AI React component generation
  generateProblemSteps.ts        # AI step-by-step trace generation
  importLeetcode.ts              # LeetCode problem/solution import
```

---

## How It Works

1. **Pre-built problems** use hand-crafted React components in `src/routes/problems/` with hardcoded step data for precise, polished visualizations.

2. **Database-backed problems** (at `/p/:slug`) use Convex-stored step data and Sandpack to render AI-generated React visualization components dynamically.

3. **Custom visualizations** (at `/create`) send user code to a Convex action, which calls the Claude API to:
   - Parse the algorithm and trace its execution on the given input
   - Generate a structured JSON array of steps (line number, description, insight, variable states, phase)
   - Optionally generate a self-contained React component for rich visual rendering

4. **Error recovery**: If a generated visualization has rendering errors, the system automatically sends the error back to Claude for a fix attempt.

---

## License

This project is open source. See the [LICENSE](LICENSE) file for details.
