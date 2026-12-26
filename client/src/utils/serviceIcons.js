import {
  Bot, Box, ChartLine, CreditCard, Database, Globe, HardDrive, KeyRound, Mail, MessageSquare, Search, Server, Workflow, Zap,
} from 'lucide-react';
import {
  siAlgolia, siAnthropic, siApacheairflow, siApachekafka, siAuth0, siBitly, siCelery, siClerk, siCloudflare, siCloudinary,
  siDicebear, siDiscord, siDocker, siElasticsearch, siFirebase, siGithub, siGoogle, siGooglegemini, siGrafana, siHubspot,
  siMapbox, siMariadb, siMistralai, siMongodb, siMysql, siNginx, siOllama, siPaypal, siPlanetscale, siPlausibleanalytics,
  siPosthog, siPostgresql, siPrometheus, siQdrant, siRabbitmq, siRazorpay, siRedis, siResend, siRss, siSentry, siShopify,
  siSqlite, siStripe, siSupabase, siTelegram, siUnsplash, siUpstash, siVercel,
} from 'simple-icons';

// Logos of well-known products. The first pattern that fits the name wins.
const LOGOS = [
  [/upstash/, siUpstash], [/postgres/, siPostgresql], [/redis|valkey/, siRedis], [/mongo/, siMongodb],
  [/mysql/, siMysql], [/mariadb/, siMariadb], [/sqlite/, siSqlite], [/planetscale/, siPlanetscale],
  [/rabbitmq/, siRabbitmq], [/kafka/, siApachekafka], [/elastic/, siElasticsearch], [/qdrant/, siQdrant],
  [/stripe/, siStripe], [/paypal/, siPaypal], [/razorpay/, siRazorpay], [/shopify/, siShopify],
  [/supabase/, siSupabase], [/firebase|firestore/, siFirebase], [/cloudinary/, siCloudinary], [/cloudflare/, siCloudflare],
  [/clerk/, siClerk], [/auth0/, siAuth0], [/resend/, siResend], [/sentry/, siSentry],
  [/posthog/, siPosthog], [/plausible/, siPlausibleanalytics], [/grafana/, siGrafana], [/prometheus/, siPrometheus],
  [/anthropic|claude/, siAnthropic], [/gemini|generative-ai/, siGooglegemini], [/mistral/, siMistralai], [/ollama/, siOllama],
  [/vercel/, siVercel], [/github/, siGithub], [/google/, siGoogle], [/hubspot/, siHubspot],
  [/discord/, siDiscord], [/telegram/, siTelegram], [/mapbox/, siMapbox], [/unsplash/, siUnsplash],
  [/bitly/, siBitly], [/dicebear/, siDicebear], [/algolia/, siAlgolia], [/airflow/, siApacheairflow],
  [/celery/, siCelery], [/nginx/, siNginx], [/docker/, siDocker], [/rss|feed/, siRss],
];

// General icons for everything else.
const KINDS = [
  [/mail|smtp|sendgrid/, Mail], [/auth|login|oauth|identity/, KeyRound], [/pay|billing/, CreditCard],
  [/openai|(^|-)ai(-|$)|gpt|llm|speech|groq|infra/, Bot], [/cache/, Zap], [/s3|storage|bucket|blob/, HardDrive],
  [/(^|-)(db|database|sql)|(db|sql)$/, Database], [/queue|worker|job|cron|scheduler|workflow/, Workflow],
  [/search|vector|catalog/, Search], [/slack|chat|notif|sms|twilio/, MessageSquare], [/analytics|axiom|metric|log|monitor|tinybird/, ChartLine],
  [/web|front|client|site|(^|-)ui|docs/, Globe],
  [/api|server|backend|gateway|order/, Server],
];

const find = (list, name) => list.find(([pattern]) => pattern.test(name))?.[1];

// Black and dark logos cannot be seen on our dark background.
function toVisible(hex) {
  const [red, green, blue] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const brightness = red * 0.3 + green * 0.59 + blue * 0.11; // the eye sees green best
  if (brightness < 40) return '#dfecf0';
  return brightness < 118 ? `color-mix(in srgb, #${hex} 60%, white)` : `#${hex}`;
}

/** Returns { logo: { path, color } } for a known product, or else { Icon }. */
export function getServiceIcon(serviceName) {
  const name = serviceName.toLowerCase();
  const logo = find(LOGOS, name);
  if (logo) return { logo: { path: logo.path, color: toVisible(logo.hex) } };
  return { Icon: find(KINDS, name) ?? Box };
}
