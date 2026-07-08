-- Extend AIProvider enum with DeepSeek, local, and (already present) custom OpenAI-compatible targets.
ALTER TYPE "AIProvider" ADD VALUE IF NOT EXISTS 'DEEPSEEK';
ALTER TYPE "AIProvider" ADD VALUE IF NOT EXISTS 'LOCAL';
