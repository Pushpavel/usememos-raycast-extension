/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Usememos Instance URL - URL of your Usememos instance (e.g., https://memos.example.com) */
  "instanceUrl": string,
  /** Access Token - Personal access token from your Usememos account settings */
  "accessToken": string,
  /** OpenAI API URL - OpenAI-compatible API endpoint */
  "openaiApiUrl": string,
  /** OpenAI API Key - API key for your OpenAI-compatible service */
  "openaiApiKey"?: string,
  /** AI Model - Model to use for AI features */
  "openaiModel": string,
  /** Sync Service URL - URL of the semantic search sync service (optional) */
  "syncServiceUrl"?: string
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `list-memos` command */
  export type ListMemos = ExtensionPreferences & {}
  /** Preferences accessible in the `create-memo` command */
  export type CreateMemo = ExtensionPreferences & {}
  /** Preferences accessible in the `search-memos` command */
  export type SearchMemos = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-ai` command */
  export type QuickAi = ExtensionPreferences & {}
  /** Preferences accessible in the `ai-conversations` command */
  export type AiConversations = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `list-memos` command */
  export type ListMemos = {}
  /** Arguments passed to the `create-memo` command */
  export type CreateMemo = {}
  /** Arguments passed to the `search-memos` command */
  export type SearchMemos = {}
  /** Arguments passed to the `quick-ai` command */
  export type QuickAi = {
  /** Ask AI anything... */
  "query": string
}
  /** Arguments passed to the `ai-conversations` command */
  export type AiConversations = {}
}

