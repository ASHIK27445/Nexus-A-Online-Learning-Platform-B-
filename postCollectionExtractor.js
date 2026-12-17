const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const SOURCE_HOSTS = [
  /(^|\.)facebook\.com$/i,
  /(^|\.)fb\.com$/i,
  /(^|\.)fb\.watch$/i,
  /(^|\.)linkedin\.com$/i,
  /(^|\.)lnkd\.in$/i,
];

const FIELD_KEYS = {
  job: [
    "title", "company", "position", "jobType", "workMode", "location",
    "openPositions", "experience", "workingDays", "workingHours",
    "salary", "salaryRanges", "deadline", "education",
    "responsibilities", "howToApply", "email", "applicationLink",
    "skills", "otherLinks",
  ],
  study_abroad: [
    "title", "university", "country", "degree", "subject", "funding",
    "deadline", "eligibility", "cgpa", "englishRequirement", "tuitionFee",
    "stipend", "applicationLink", "otherLinks",
  ],
};

const FIELD_LABELS = {
  company: /(?:company(?:\s+name)?|organization|employer)\s*[:\-]\s*([^\n]+)/i,
  position: /(?:job\s+title|position|role)\s*[:\-]\s*([^\n]+)/i,
  location: /(?:location|based\s+in)\s*[:\-]\s*([^\n]+)/i,
  experience: /(?:experience(?:\s+required)?|years?\s+of\s+experience)\s*[:\-]\s*([^\n]+)/i,
  workingDays: /(?:working\s+days|work\s+days|schedule)\s*[:\-]\s*([^\n]+)/i,
  workingHours: /(?:working\s+hours|work\s+hours|hours)\s*[:\-]\s*([^\n]+)/i,
  salary: /(?:salary|compensation|pay)\s*[:\-]\s*([^\n]+)/i,
  deadline: /(?:application\s+deadline|deadline|apply\s+before|last\s+date)\s*[:\-]\s*([^\n]+)/i,
  university: /(?:university|institution)\s*[:\-]\s*([^\n]+)/i,
  country: /country\s*[:\-]\s*([^\n]+)/i,
  subject: /(?:subject|program|programme|field\s+of\s+study)\s*[:\-]\s*([^\n]+)/i,
  eligibility: /(?:eligibility|eligible\s+applicants?|requirements?)\s*[:\-]\s*([^\n]+)/i,
  cgpa: /(?:minimum\s+)?cgpa(?:\s+requirement)?\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?(?:\s*\/\s*[0-9]+(?:\.[0-9]+)?)?)/i,
  tuitionFee: /(?:tuition(?:\s+fee)?|fee)\s*[:\-]\s*([^\n]+)/i,
  stipend: /stipend\s*[:\-]\s*([^\n]+)/i,
  skills: /(?:required\s+)?skills?\s*[:\-]\s*([^\n]+)/i,
};

function cleanValue(value) {
  return value?.trim().replace(/[.;,]+$/, "") || null;
}

function matchValue(text, pattern) {
  return cleanValue(text.match(pattern)?.[1]);
}

function getUrls(text = "") {
  return [...text.matchAll(URL_PATTERN)]
    .map(([url]) => url.replace(/[),.;!?]+$/, ""))
    .filter((url) => {
      try {
        return ["http:", "https:"].includes(new URL(url).protocol);
      } catch {
        return false;
      }
    });
}

function isSupportedPostUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      SOURCE_HOSTS.some((hostPattern) => hostPattern.test(url.hostname))
    );
  } catch {
    return false;
  }
}

function extractDeadline(text) {
  return matchValue(text, FIELD_LABELS.deadline) ||
    extractSection(text, /^(?:application\s+)?deadline$/i) ||
    cleanValue(text.match(/\bby\s+([A-Z][A-Za-z]+\s+\d{1,2},?\s+\d{4})/i)?.[1]);
}

function normalizeSectionHeading(line) {
  return line
    .normalize("NFKC")
    .replace(/[^A-Za-z0-9&/()' -]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function extractSection(text, headingPattern) {
  const lines = text.split(/\r?\n/);
  const headingIndex = lines.findIndex((line) => headingPattern.test(normalizeSectionHeading(line)));
  if (headingIndex < 0) return null;

  const content = [];
  const headingContent = lines[headingIndex].match(/^[^:]+:\s*(.+)$/)?.[1];
  if (headingContent) content.push(headingContent.trim());

  for (const line of lines.slice(headingIndex + 1)) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (content.length) break;
      continue;
    }
    const heading = normalizeSectionHeading(trimmed);
    if (/^(?:job details|work details|open positions|salary range|introducing our ai prompt challenge|education(?: & requirements)?|key responsibilities|responsibilities|benefits|note|how to apply)$/.test(heading) ||
      /^(?:application deadline|deadline|apply here)\b/.test(heading)) {
      break;
    }
    if (/^[A-Za-z][A-Za-z0-9 &/()'-]{1,60}:\s*$/.test(trimmed)) break;
    content.push(trimmed.replace(/^[-*•]\s*/, ""));
  }
  return content.join("\n").trim() || null;
}

function extractSkills(text) {
  const labelledSkills = matchValue(text, FIELD_LABELS.skills);
  if (labelledSkills) {
    return labelledSkills.split(/[,;|]/).map((item) => item.trim()).filter(Boolean);
  }

  const requirements = text.match(
    /(?:requirements?|qualifications?)\s*:\s*((?:[ \t]*[-*•][ \t]*[^\n]+\n?)+)/i
  )?.[1];
  if (!requirements) return [];

  return requirements
    .split(/\r?\n/)
    .map((item) => cleanValue(item.replace(/^\s*[-*•]\s*/, "")))
    .filter((item) =>
      item &&
      !/\bexperience\b|\b(?:job type|work mode|salary)\s*:/i.test(item) &&
      !/\b(?:bachelor|master|degree|education|graduate|diploma)\b/i.test(item)
    );
}

function extractTitle(text) {
  const firstLine = text.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
  return cleanValue(firstLine?.replace(/^(?:post\s+)?title\s*[:\-]\s*/i, ""))?.slice(0, 2000) || null;
}

function classifyPost(text = "") {
  const normalized = text.normalize("NFKC").toLowerCase();
  const jobTerms = [
    /\bwe are hiring\b/, /\bhiring\b/, /\bjob\b/, /\bvacanc(?:y|ies)\b/,
    /\bcareer opportunity\b/, /\bapply now\b/, /\bposition\b/, /\binternship\b/,
    /\bfull[\s-]?time\b/, /\bpart[\s-]?time\b/, /\bjob type\b/,
  ];
  const studyTerms = [
    /\bscholarship\b/, /\bstudy abroad\b/, /\badmission\b/, /\buniversity\b/,
    /\binternational students?\b/, /\bfully funded\b/, /\bielts\b/, /\btoefl\b/,
    /\bmaster'?s\b/, /\bbachelor'?s\b/, /\bph\.?d\.?\b/,
  ];
  const jobScore = jobTerms.filter((term) => term.test(normalized)).length;
  const studyScore = studyTerms.filter((term) => term.test(normalized)).length;
  if (jobScore === studyScore || Math.max(jobScore, studyScore) === 0) return null;
  return jobScore > studyScore ? "job" : "study_abroad";
}

function extractUrlsAndApplicationLink(text, howToApply) {
  const urls = [...new Set(getUrls(text))];
  const labelledLink = text.match(
    /(?:application|apply|registration|career)[^\n]{0,100}?(https?:\/\/[^\s<>"']+)/i
  )?.[1]?.replace(/[),.;!?]+$/, "");
  const applicationLink =
    getUrls(howToApply || "")[0] ||
    labelledLink ||
    urls.find((url) => /apply|application|admission|register|career/i.test(url)) ||
    null;
  return {
    applicationLink,
    otherLinks: urls.filter((url) => url !== applicationLink),
  };
}

function baseFields(category, title) {
  return Object.fromEntries(
    FIELD_KEYS[category].map((key) => [
      key,
      key === "title" ? title : key === "skills" || key === "otherLinks" ? [] : null,
    ])
  );
}

function extractJobFields(text, title) {
  const howToApply = extractSection(text, /^how\s+to\s+apply$/i);
  const requirements = extractSection(text, /^(?:education\s*&\s*)?requirements?$/i);
  const openPositions = extractSection(text, /^open\s+positions$/i)
    ?.split(/\r?\n/)
    .map((line) => line.replace(/^\d+[.)]\s*/, ""))
    .join("\n") || null;
  const salaryRanges = extractSection(text, /^salary\s+range$/i)
    ?.split(/\r?\n/)
    .map((line) => line.replace(/^\d+[.)]\s*/, ""))
    .join("\n") || null;
  const education =
    matchValue(text, /(?:education|educational\s+qualification)\s*[:\-]\s*([^\n]+)/i) ||
    requirements?.split(/\r?\n/)
      .filter((line) => /\b(?:bachelor|master|degree|education|graduate|diploma)\b/i.test(line))
      .map(cleanValue)
      .join("\n") ||
    null;
  const responsibilities = extractSection(text, /^(?:key\s+)?responsibilities$/i);
  const links = extractUrlsAndApplicationLink(text, howToApply);
  const hiringSentence = text.match(
    /(?:looking\s+for|seeking)\s+(?:an?\s+|the\s+)?([^.\n]+?)(?:\s+to\s+(?:join|work)|[.!?\n]|$)/i
  )?.[1] || text.match(
    /\bhiring\s+(?:an?\s+|the\s+)?([^.\n]+?)(?:[.!?\n]|$)/i
  )?.[1];
  const hiringCompany = text.match(
    /(?:^|\n)\s*([A-Z][A-Za-z0-9&.,' -]{1,80}?)\s+is\s+(?:looking|hiring|seeking)\b/
  )?.[1];
  const titleCompany = title.match(/\b(?:we['’]re\s+)?hiring\s*[|:\-]\s*(.+)$/i)?.[1];
  const fields = {
    ...baseFields("job", title),
    company: matchValue(text, FIELD_LABELS.company) || cleanValue(hiringCompany) || cleanValue(titleCompany),
    position:
      matchValue(text, FIELD_LABELS.position) ||
      cleanValue(hiringSentence) ||
      cleanValue(text.match(/\binternship\s+(?:program|programme|position)\b[^\n]*/i)?.[0]),
    openPositions,
    jobType: /\binternship\b/i.test(text)
      ? "Internship"
      : /\bpart[\s-]?time\b/i.test(text)
        ? "Part-time"
        : /\bfull[\s-]?time\b/i.test(text)
          ? "Full-time"
          : /\bcontract\b/i.test(text)
            ? "Contract"
            : null,
    workMode: /\bremote\b/i.test(text)
      ? "Remote"
      : /\bhybrid\b/i.test(text)
        ? "Hybrid"
        : /\bon[\s-]?site\b|\bin[\s-]?office\b/i.test(text)
          ? "On-site"
          : null,
    location:
      matchValue(text, FIELD_LABELS.location) ||
      cleanValue(text.match(/\b(?:our\s+)?(?:team|office|role|position)\s+in\s+([A-Z][A-Za-z]+(?:,\s*[A-Z][A-Za-z ]+)*)/i)?.[1]),
    experience:
      matchValue(text, FIELD_LABELS.experience) ||
      cleanValue(text.match(/\b\d+(?:\.\d+)?\+?\s*(?:to|-|–)?\s*\d*(?:\.\d+)?\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience\b/i)?.[0]),
    workingDays: matchValue(text, FIELD_LABELS.workingDays),
    workingHours: matchValue(text, FIELD_LABELS.workingHours),
    salary: matchValue(text, FIELD_LABELS.salary),
    salaryRanges,
    deadline: extractDeadline(text),
    education,
    responsibilities,
    howToApply,
    email: text.match(EMAIL_PATTERN)?.[0] || null,
    ...links,
    skills: extractSkills(text),
  };
  return fields;
}

function extractStudyAbroadFields(text, title) {
  const links = extractUrlsAndApplicationLink(text);
  const degreeMatch = text.match(/\b(bachelor'?s?|master'?s?|ph\.?d\.?|doctoral)\b/i);
  const funding = /\bfully funded\b/i.test(text)
    ? "Fully Funded"
    : /\bpartial(?:ly)? funded\b/i.test(text)
      ? "Partial"
      : /\btuition waiver\b/i.test(text)
        ? "Tuition Waiver"
        : null;
  const englishRequirement = text.match(
    /\b(?:IELTS|TOEFL|MOI)\b(?:\s*(?:requirement)?\s*[:\-]?\s*[0-9]+(?:\.[0-9]+)?(?:\s*(?:overall|band))?)?/i
  )?.[0] || null;

  return {
    ...baseFields("study_abroad", title),
    university: matchValue(text, FIELD_LABELS.university),
    country: matchValue(text, FIELD_LABELS.country),
    degree: cleanValue(degreeMatch?.[0]),
    subject: matchValue(text, FIELD_LABELS.subject),
    funding,
    deadline: extractDeadline(text),
    eligibility: matchValue(text, FIELD_LABELS.eligibility),
    cgpa: matchValue(text, FIELD_LABELS.cgpa),
    englishRequirement: cleanValue(englishRequirement),
    tuitionFee: matchValue(text, FIELD_LABELS.tuitionFee),
    stipend: matchValue(text, FIELD_LABELS.stipend),
    ...links,
  };
}

function extractPost(text, requestedCategory) {
  const extractionText = text.normalize("NFKC");
  const category =
    requestedCategory === "job" || requestedCategory === "study_abroad"
      ? requestedCategory
      : classifyPost(extractionText);
  const title = extractTitle(extractionText);

  if (!category) {
    return { category: null, fields: { title }, sourceText: text };
  }

  return {
    category,
    fields: category === "job"
      ? extractJobFields(extractionText, title)
      : extractStudyAbroadFields(extractionText, title),
    sourceText: text,
  };
}

module.exports = {
  FIELD_KEYS,
  classifyPost,
  extractPost,
  isSupportedPostUrl,
};
