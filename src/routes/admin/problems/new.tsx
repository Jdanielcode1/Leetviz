import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { useConvexAction, useConvexMutation } from '@convex-dev/react-query'
import { api } from '../../../../convex/_generated/api'

export const Route = createFileRoute('/admin/problems/new')({
  component: NewProblemPage,
})

interface Example {
  input: string
  output: string
  explanation: string
}

interface TestCase {
  id: number
  label: string
  input: string
}

function NewProblemPage() {
  const navigate = useNavigate()

  // Form state
  const [number, setNumber] = useState('')
  const [slug, setSlug] = useState('')
  const [title, setTitle] = useState('')
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [tags, setTags] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [constraints, setConstraints] = useState('')
  const [examples, setExamples] = useState<Array<Example>>([{ input: '', output: '', explanation: '' }])
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState('python')
  const [codeFilename, setCodeFilename] = useState('solution.py')
  const [testCases, setTestCases] = useState<Array<TestCase>>([{ id: 1, label: 'Test 1', input: '' }])
  const [visualizationType, setVisualizationType] = useState('array')
  const [timeComplexity, setTimeComplexity] = useState('')
  const [spaceComplexity, setSpaceComplexity] = useState('')

  const [isGeneratingSteps, setIsGeneratingSteps] = useState(false)
  const [generationStatus, setGenerationStatus] = useState('')

  // LeetCode import state
  const [leetcodeUrl, setLeetcodeUrl] = useState('')
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState('')

  // Solution import state
  const [solutionUrl, setSolutionUrl] = useState('')
  const [isImportingSolution, setIsImportingSolution] = useState(false)
  const [solutionImportError, setSolutionImportError] = useState('')

  const createProblem = useMutation({
    mutationFn: useConvexMutation(api.problems.createProblem),
  })

  const generateSteps = useMutation({
    mutationFn: useConvexAction(api.generateProblemSteps.generateStepsForProblemTestCase),
  })

  const importFromLeetcode = useMutation({
    mutationFn: useConvexAction(api.importLeetcode.importFromLeetcode),
  })

  const importSolutionFromLeetcode = useMutation({
    mutationFn: useConvexAction(api.importLeetcode.importSolutionFromLeetcode),
  })

  // Handle LeetCode import
  const handleImport = async () => {
    if (!leetcodeUrl) return

    setIsImporting(true)
    setImportError('')

    try {
      const data = await importFromLeetcode.mutateAsync({ url: leetcodeUrl })

      // Populate form fields
      setNumber(data.number)
      setTitle(data.title)
      setSlug(data.slug)
      setDifficulty(data.difficulty)
      setDescription(data.description)
      setConstraints(data.constraints.join('\n'))
      setExamples(
        data.examples.map((ex) => ({
          input: ex.input,
          output: ex.output,
          explanation: ex.explanation || '',
        }))
      )
      setTags(data.tags.join(', '))
      setCategory(data.category)

      // Auto-populate test cases from examples
      setTestCases(
        data.examples.map((ex, i) => ({
          id: i + 1,
          label: `Example ${i + 1}`,
          input: ex.input,
        }))
      )

      // Clear the URL input after successful import
      setLeetcodeUrl('')
    } catch (error) {
      console.error('Import failed:', error)
      setImportError(
        error instanceof Error ? error.message : 'Failed to import. Please try again.'
      )
    } finally {
      setIsImporting(false)
    }
  }

  // Handle solution import
  const handleSolutionImport = async () => {
    if (!solutionUrl) return

    setIsImportingSolution(true)
    setSolutionImportError('')

    try {
      const data = await importSolutionFromLeetcode.mutateAsync({ url: solutionUrl })

      // Populate code fields only
      setCode(data.code)
      setLanguage(data.language)
      setCodeFilename(getFilename(data.language))

      // Clear the URL input after successful import
      setSolutionUrl('')
    } catch (error) {
      console.error('Solution import failed:', error)
      setSolutionImportError(
        error instanceof Error ? error.message : 'Failed to import solution. Please try again.'
      )
    } finally {
      setIsImportingSolution(false)
    }
  }

  // Helper to get filename from language
  const getFilename = (lang: string): string => {
    const extensions: Record<string, string> = {
      python: 'solution.py',
      javascript: 'solution.js',
      typescript: 'solution.ts',
      java: 'Solution.java',
      cpp: 'solution.cpp',
    }
    return extensions[lang] || 'solution.py'
  }

  // Auto-generate slug from title
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle)
    if (!slug || slug === generateSlug(title)) {
      setSlug(generateSlug(newTitle))
    }
  }

  const generateSlug = (text: string) => {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      // Create the problem first
      const problemId = await createProblem.mutateAsync({
        number,
        slug,
        title,
        difficulty,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        category,
        description,
        constraints: constraints.split('\n').filter(Boolean),
        examples: examples.filter((ex) => ex.input || ex.output),
        code,
        language,
        codeFilename,
        testCases,
        visualizationType,
        timeComplexity: timeComplexity || undefined,
        spaceComplexity: spaceComplexity || undefined,
      })

      // Generate steps for each test case
      setIsGeneratingSteps(true)
      for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i]
        setGenerationStatus(`Generating steps for test case ${i + 1}/${testCases.length}...`)
        await generateSteps.mutateAsync({
          problemId,
          testCaseId: tc.id,
          testInput: tc.input,
        })
      }

      setIsGeneratingSteps(false)
      navigate({ to: '/admin' })
    } catch (error) {
      console.error('Failed to create problem:', error)
      setIsGeneratingSteps(false)
      setGenerationStatus('')
    }
  }

  const addExample = () => {
    setExamples([...examples, { input: '', output: '', explanation: '' }])
  }

  const removeExample = (index: number) => {
    setExamples(examples.filter((_, i) => i !== index))
  }

  const updateExample = (index: number, field: keyof Example, value: string) => {
    const updated = [...examples]
    updated[index] = { ...updated[index], [field]: value }
    setExamples(updated)
  }

  const addTestCase = () => {
    const newId = Math.max(...testCases.map((tc) => tc.id), 0) + 1
    setTestCases([...testCases, { id: newId, label: `Test ${newId}`, input: '' }])
  }

  const removeTestCase = (index: number) => {
    setTestCases(testCases.filter((_, i) => i !== index))
  }

  const updateTestCase = (index: number, field: keyof TestCase, value: string | number) => {
    const updated = [...testCases]
    updated[index] = { ...updated[index], [field]: value }
    setTestCases(updated)
  }

  return (
    <div className="min-h-screen bg-[#0a1628] text-slate-100">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Outfit:wght@400;500;600;700&display=swap');
        .font-mono { font-family: 'IBM Plex Mono', monospace; }
        .font-display { font-family: 'Outfit', sans-serif; }
      `}</style>

      {/* Header */}
      <div className="border-b border-slate-700 bg-slate-900/50">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Link
              to="/admin"
              className="text-slate-500 hover:text-cyan-400 transition-colors font-mono text-sm"
            >
              &larr; Back to Dashboard
            </Link>
            <span className="text-slate-700">/</span>
            <h1 className="text-xl font-display font-bold text-slate-100">
              New Problem
            </h1>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="max-w-5xl mx-auto px-6 py-8">
        <div className="space-y-8">
          {/* Import from LeetCode */}
          <Section title="Import from LeetCode">
            <div className="space-y-4">
              {/* Problem URL */}
              <div className="bg-slate-800/30 rounded-lg p-3 space-y-2">
                <label className="text-sm text-slate-400">Problem URL</label>
                <div className="flex gap-3">
                  <input
                    type="url"
                    value={leetcodeUrl}
                    onChange={(e) => setLeetcodeUrl(e.target.value)}
                    placeholder="https://leetcode.com/problems/two-sum/"
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleImport}
                    disabled={isImporting || !leetcodeUrl}
                    className="px-5 py-2 rounded-lg bg-cyan-600 text-white hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono text-sm whitespace-nowrap"
                  >
                    {isImporting ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Importing...
                      </span>
                    ) : (
                      'Import Problem'
                    )}
                  </button>
                </div>
                {importError && (
                  <p className="text-red-400 text-xs">{importError}</p>
                )}
              </div>

              {/* Solution URL */}
              <div className="bg-slate-800/30 rounded-lg p-3 space-y-2">
                <label className="text-sm text-slate-400">Solution URL (optional)</label>
                <div className="flex gap-3">
                  <input
                    type="url"
                    value={solutionUrl}
                    onChange={(e) => setSolutionUrl(e.target.value)}
                    placeholder="https://leetcode.com/problems/.../solutions/..."
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSolutionImport}
                    disabled={isImportingSolution || !solutionUrl}
                    className="px-5 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono text-sm whitespace-nowrap"
                  >
                    {isImportingSolution ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Importing...
                      </span>
                    ) : (
                      'Import Code'
                    )}
                  </button>
                </div>
                {solutionImportError && (
                  <p className="text-red-400 text-xs">{solutionImportError}</p>
                )}
                <p className="text-slate-500 text-xs">
                  Paste a solution URL to auto-fill the code field.
                </p>
              </div>
            </div>
          </Section>

          {/* Basic Info */}
          <Section title="Basic Information">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Problem Number"
                value={number}
                onChange={setNumber}
                placeholder="e.g., 1, 42, 121"
              />
              <Input
                label="Slug"
                value={slug}
                onChange={setSlug}
                placeholder="e.g., two-sum"
              />
            </div>
            <Input
              label="Title"
              value={title}
              onChange={handleTitleChange}
              placeholder="e.g., Two Sum"
            />
            <div className="grid grid-cols-3 gap-4">
              <Select
                label="Difficulty"
                value={difficulty}
                onChange={(v) => setDifficulty(v as 'easy' | 'medium' | 'hard')}
                options={[
                  { value: 'easy', label: 'Easy' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'hard', label: 'Hard' },
                ]}
              />
              <Input
                label="Category"
                value={category}
                onChange={setCategory}
                placeholder="e.g., Array"
              />
              <Input
                label="Tags (comma-separated)"
                value={tags}
                onChange={setTags}
                placeholder="e.g., Array, Hash Table"
              />
            </div>
          </Section>

          {/* Problem Content */}
          <Section title="Problem Content">
            <TextArea
              label="Description"
              value={description}
              onChange={setDescription}
              placeholder="Write the problem description..."
              rows={6}
            />
            <TextArea
              label="Constraints (one per line)"
              value={constraints}
              onChange={setConstraints}
              placeholder="1 <= nums.length <= 10^4&#10;-10^9 <= nums[i] <= 10^9"
              rows={4}
            />
          </Section>

          {/* Examples */}
          <Section title="Examples">
            {examples.map((example, index) => (
              <div key={index} className="bg-slate-800/30 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono text-slate-400">
                    Example {index + 1}
                  </span>
                  {examples.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeExample(index)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Input
                  label="Input"
                  value={example.input}
                  onChange={(v) => updateExample(index, 'input', v)}
                  placeholder="nums = [2,7,11,15], target = 9"
                />
                <Input
                  label="Output"
                  value={example.output}
                  onChange={(v) => updateExample(index, 'output', v)}
                  placeholder="[0,1]"
                />
                <Input
                  label="Explanation (optional)"
                  value={example.explanation}
                  onChange={(v) => updateExample(index, 'explanation', v)}
                  placeholder="Because nums[0] + nums[1] == 9..."
                />
              </div>
            ))}
            <button
              type="button"
              onClick={addExample}
              className="w-full py-2 rounded-lg border border-dashed border-slate-600 text-slate-400 hover:border-cyan-500 hover:text-cyan-400 transition-colors text-sm"
            >
              + Add Example
            </button>
          </Section>

          {/* Code */}
          <Section title="Solution Code">
            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Language"
                value={language}
                onChange={setLanguage}
                options={[
                  { value: 'python', label: 'Python' },
                  { value: 'javascript', label: 'JavaScript' },
                  { value: 'typescript', label: 'TypeScript' },
                  { value: 'java', label: 'Java' },
                  { value: 'cpp', label: 'C++' },
                ]}
              />
              <Input
                label="Filename"
                value={codeFilename}
                onChange={setCodeFilename}
                placeholder="solution.py"
              />
            </div>
            <TextArea
              label="Code"
              value={code}
              onChange={setCode}
              placeholder="def twoSum(nums, target):&#10;    ..."
              rows={12}
              className="font-mono text-sm"
            />
          </Section>

          {/* Test Cases */}
          <Section title="Test Cases">
            {testCases.map((tc, index) => (
              <div key={tc.id} className="bg-slate-800/30 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono text-slate-400">
                    Test Case {index + 1}
                  </span>
                  {testCases.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTestCase(index)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Input
                  label="Label"
                  value={tc.label}
                  onChange={(v) => updateTestCase(index, 'label', v)}
                  placeholder="Test 1"
                />
                <TextArea
                  label="Input (for Claude to trace)"
                  value={tc.input}
                  onChange={(v) => updateTestCase(index, 'input', v)}
                  placeholder="nums = [2,7,11,15], target = 9"
                  rows={2}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={addTestCase}
              className="w-full py-2 rounded-lg border border-dashed border-slate-600 text-slate-400 hover:border-cyan-500 hover:text-cyan-400 transition-colors text-sm"
            >
              + Add Test Case
            </button>
          </Section>

          {/* Visualization */}
          <Section title="Visualization Settings">
            <Select
              label="Visualization Type"
              value={visualizationType}
              onChange={setVisualizationType}
              options={[
                { value: 'array', label: 'Array (with pointers)' },
                { value: 'array-two-pointers', label: 'Array (two pointers)' },
                { value: 'linked-list', label: 'Linked List' },
                { value: 'matrix', label: 'Matrix / Grid' },
                { value: 'stack', label: 'Stack' },
                { value: 'hash-map', label: 'Hash Map' },
                { value: 'generic', label: 'Generic (variables only)' },
              ]}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Time Complexity (optional)"
                value={timeComplexity}
                onChange={setTimeComplexity}
                placeholder="O(n)"
              />
              <Input
                label="Space Complexity (optional)"
                value={spaceComplexity}
                onChange={setSpaceComplexity}
                placeholder="O(1)"
              />
            </div>
          </Section>

          {/* Submit */}
          <div className="flex items-center justify-end gap-4 pt-4 border-t border-slate-700">
            {isGeneratingSteps && (
              <span className="text-cyan-400 text-sm font-mono">
                {generationStatus}
              </span>
            )}
            <Link
              to="/admin"
              className="px-4 py-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors font-mono text-sm"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={createProblem.isPending || isGeneratingSteps}
              className="px-6 py-2 rounded-lg bg-cyan-600 text-white hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono text-sm"
            >
              {createProblem.isPending
                ? 'Creating...'
                : isGeneratingSteps
                  ? 'Generating Steps...'
                  : 'Create Problem'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

// Reusable form components
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-display font-semibold text-slate-100 border-b border-slate-700 pb-2">
        {title}
      </h2>
      {children}
    </div>
  )
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  className = '',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div>
      <label className="block text-sm text-slate-400 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 ${className}`}
      />
    </div>
  )
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  className = '',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  className?: string
}) {
  return (
    <div>
      <label className="block text-sm text-slate-400 mb-1">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-none ${className}`}
      />
    </div>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
}) {
  return (
    <div>
      <label className="block text-sm text-slate-400 mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 focus:outline-none focus:border-cyan-500"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}
