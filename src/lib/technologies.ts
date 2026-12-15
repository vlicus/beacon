import { z } from "zod";

type Technology = { label: string; pattern: RegExp };

/**
 * Technologies Beacon recognises in a job's title and description. The id goes in the URL (`?tech=react`),
 * so it never changes once published. Words that are also everyday English (React, Go, Swift, Spring,
 * Express, Rust…) match case-sensitively; the rest ignore case.
 *
 * shortcut: bare C and R match too much prose; add them with context rules if users ask.
 */
export const TECHNOLOGIES = {
  // Languages
  javascript: { label: "JavaScript", pattern: /\bjava ?script\b|\bJS\b/i },
  typescript: { label: "TypeScript", pattern: /\btype ?script\b/i },
  python: { label: "Python", pattern: /\bpython\b/i },
  java: { label: "Java", pattern: /\bjava\b/i },
  kotlin: { label: "Kotlin", pattern: /\bkotlin\b/i },
  scala: { label: "Scala", pattern: /\bscala\b/i },
  go: { label: "Go", pattern: /\b(?:[Gg]olang\b|Go\b(?!-))/ },
  rust: { label: "Rust", pattern: /\bRust\b/ },
  ruby: { label: "Ruby", pattern: /\bruby\b/i },
  php: { label: "PHP", pattern: /\bphp\b/i },
  csharp: { label: "C#", pattern: /(?<![\w#])C#(?![\w#])|\bc ?sharp\b/i },
  cpp: { label: "C++", pattern: /(?<!\w)C\+\+|\bcpp\b/i },
  swift: { label: "Swift", pattern: /\bSwift\b/ },
  "objective-c": { label: "Objective-C", pattern: /\bobjective-?c\b/i },
  dart: { label: "Dart", pattern: /\bDart\b/ },
  elixir: { label: "Elixir", pattern: /\belixir\b/i },
  erlang: { label: "Erlang", pattern: /\berlang\b/i },
  haskell: { label: "Haskell", pattern: /\bhaskell\b/i },
  clojure: { label: "Clojure", pattern: /\bclojure\b/i },
  perl: { label: "Perl", pattern: /\bperl\b/i },
  lua: { label: "Lua", pattern: /\bLua\b/ },
  solidity: { label: "Solidity", pattern: /\bsolidity\b/i },
  sql: { label: "SQL", pattern: /\bSQL\b/ },
  bash: { label: "Bash", pattern: /\bbash\b|\bshell scripting\b/i },

  // Front end
  react: { label: "React", pattern: /\bReact(?:\.?js|JS)?\b/ },
  "react-native": { label: "React Native", pattern: /\breact native\b/i },
  nextjs: { label: "Next.js", pattern: /\bnext\.?js\b/i },
  vue: { label: "Vue", pattern: /\bvue(?:\.?js)?\b/i },
  nuxt: { label: "Nuxt", pattern: /\bnuxt(?:\.?js)?\b/i },
  angular: { label: "Angular", pattern: /\bangular(?:js)?\b/i },
  svelte: { label: "Svelte", pattern: /\bsvelte(?:kit)?\b/i },
  redux: { label: "Redux", pattern: /\bredux\b/i },
  tailwind: { label: "Tailwind CSS", pattern: /\btailwind\b/i },
  html: { label: "HTML", pattern: /\bHTML5?\b/ },
  css: { label: "CSS", pattern: /\bCSS3?\b/ },
  sass: { label: "Sass", pattern: /\bsass\b|\bscss\b/i },
  webpack: { label: "webpack", pattern: /\bwebpack\b/i },
  vite: { label: "Vite", pattern: /\bVite\b/ },
  storybook: { label: "Storybook", pattern: /\bstorybook\b/i },
  graphql: { label: "GraphQL", pattern: /\bgraphql\b/i },
  jquery: { label: "jQuery", pattern: /\bjquery\b/i },

  // Mobile
  android: { label: "Android", pattern: /\bandroid\b/i },
  ios: { label: "iOS", pattern: /\biOS\b/ },
  flutter: { label: "Flutter", pattern: /\bflutter\b/i },
  swiftui: { label: "SwiftUI", pattern: /\bswiftui\b/i },
  "jetpack-compose": { label: "Jetpack Compose", pattern: /\bjetpack compose\b/i },

  // Back end
  nodejs: { label: "Node.js", pattern: /\b(?:Node(?:\.?js|JS)?|node\.?js)\b/ },
  express: { label: "Express", pattern: /\bExpress(?:\.?js)?\b/ },
  nestjs: { label: "NestJS", pattern: /\bnest\.?js\b/i },
  django: { label: "Django", pattern: /\bdjango\b/i },
  flask: { label: "Flask", pattern: /\bFlask\b/ },
  fastapi: { label: "FastAPI", pattern: /\bfastapi\b/i },
  rails: { label: "Ruby on Rails", pattern: /\b(?:Rails|RoR)\b/ },
  laravel: { label: "Laravel", pattern: /\blaravel\b/i },
  symfony: { label: "Symfony", pattern: /\bsymfony\b/i },
  spring: { label: "Spring", pattern: /\bSpring\b/ },
  dotnet: { label: ".NET", pattern: /(?<![\w.])(?:asp)?\.net\b|\bdotnet\b/i },
  deno: { label: "Deno", pattern: /\bDeno\b/ },

  // Data
  postgresql: { label: "PostgreSQL", pattern: /\bpostgres(?:ql)?\b/i },
  mysql: { label: "MySQL", pattern: /\bmysql\b/i },
  mongodb: { label: "MongoDB", pattern: /\bmongo(?:db)?\b/i },
  redis: { label: "Redis", pattern: /\bredis\b/i },
  elasticsearch: { label: "Elasticsearch", pattern: /\belastic ?search\b/i },
  cassandra: { label: "Cassandra", pattern: /\bCassandra\b/ },
  dynamodb: { label: "DynamoDB", pattern: /\bdynamo ?db\b/i },
  sqlite: { label: "SQLite", pattern: /\bsqlite\b/i },
  snowflake: { label: "Snowflake", pattern: /\bSnowflake\b/ },
  bigquery: { label: "BigQuery", pattern: /\bbig ?query\b/i },
  kafka: { label: "Kafka", pattern: /\bkafka\b/i },
  rabbitmq: { label: "RabbitMQ", pattern: /\brabbit ?mq\b/i },
  spark: { label: "Spark", pattern: /\b(?:Py)?Spark\b/ },
  airflow: { label: "Airflow", pattern: /\bairflow\b/i },
  dbt: { label: "dbt", pattern: /\bdbt\b/ },
  pandas: { label: "pandas", pattern: /\bpandas\b/i },
  numpy: { label: "NumPy", pattern: /\bnumpy\b/i },
  pytorch: { label: "PyTorch", pattern: /\bpy ?torch\b/i },
  tensorflow: { label: "TensorFlow", pattern: /\btensor ?flow\b/i },
  "scikit-learn": { label: "scikit-learn", pattern: /\bscikit-?learn\b|\bsklearn\b/i },
  langchain: { label: "LangChain", pattern: /\blang ?chain\b/i },
  hadoop: { label: "Hadoop", pattern: /\bhadoop\b/i },

  // Cloud and DevOps
  aws: { label: "AWS", pattern: /\bAWS\b|\bAmazon Web Services\b/ },
  gcp: { label: "Google Cloud", pattern: /\bGCP\b|\bGoogle Cloud\b/ },
  azure: { label: "Azure", pattern: /\bAzure\b/ },
  docker: { label: "Docker", pattern: /\bdocker\b/i },
  kubernetes: { label: "Kubernetes", pattern: /\bkubernetes\b|\bk8s\b/i },
  terraform: { label: "Terraform", pattern: /\bterraform\b/i },
  ansible: { label: "Ansible", pattern: /\bansible\b/i },
  helm: { label: "Helm", pattern: /\bHelm\b/ },
  jenkins: { label: "Jenkins", pattern: /\bJenkins\b/ },
  "github-actions": { label: "GitHub Actions", pattern: /\bgithub actions\b/i },
  "gitlab-ci": { label: "GitLab CI", pattern: /\bgitlab[ -]ci\b/i },
  linux: { label: "Linux", pattern: /\blinux\b/i },
  prometheus: { label: "Prometheus", pattern: /\bPrometheus\b/ },
  grafana: { label: "Grafana", pattern: /\bgrafana\b/i },
  datadog: { label: "Datadog", pattern: /\bdatadog\b/i },
  nginx: { label: "NGINX", pattern: /\bnginx\b/i },
  cloudflare: { label: "Cloudflare", pattern: /\bcloudflare\b/i },

  // Testing
  jest: { label: "Jest", pattern: /\bJest\b/ },
  cypress: { label: "Cypress", pattern: /\bCypress\b/ },
  playwright: { label: "Playwright", pattern: /\bPlaywright\b/ },
  selenium: { label: "Selenium", pattern: /\bselenium\b/i },
  vitest: { label: "Vitest", pattern: /\bvitest\b/i },

  // Other
  unity: { label: "Unity", pattern: /\bUnity(?:3D)?\b/ },
  unreal: { label: "Unreal Engine", pattern: /\bunreal engine\b/i },
  figma: { label: "Figma", pattern: /\bfigma\b/i },
} as const satisfies Record<string, Technology>;

export type TechId = keyof typeof TECHNOLOGIES;

export const TECH_IDS = Object.keys(TECHNOLOGIES) as TechId[];

export const TechIdSchema = z.enum(TECH_IDS);

/** The technologies a text mentions, once each, in dictionary order. */
export function findTechnologies(text: string): TechId[] {
  return TECH_IDS.filter((id) => TECHNOLOGIES[id].pattern.test(text));
}
