export function parseFeature(source, filename = 'unknown.feature') {
  const feature = {
    filename,
    name: '',
    tags: [],
    background: [],
    scenarios: [],
  };
  let pendingTags = [];
  let mode = 'feature';
  let scenario = null;

  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) {
      pendingTags.push(...line.split(/\s+/).filter(Boolean));
      continue;
    }
    if (line.startsWith('Feature:')) {
      feature.name = line.slice('Feature:'.length).trim();
      feature.tags = pendingTags;
      pendingTags = [];
      mode = 'feature';
      continue;
    }
    if (line.startsWith('Background:')) {
      mode = 'background';
      scenario = null;
      pendingTags = [];
      continue;
    }
    if (line.startsWith('Scenario:')) {
      scenario = {
        name: line.slice('Scenario:'.length).trim(),
        tags: pendingTags,
        steps: [],
      };
      pendingTags = [];
      feature.scenarios.push(scenario);
      mode = 'scenario';
      continue;
    }
    const stepMatch = line.match(/^(Given|When|Then|And|But)\s+(.*)$/);
    if (!stepMatch) {
      const stepsStarted = (mode === 'background' && feature.background.length > 0)
        || (mode === 'scenario' && scenario && scenario.steps.length > 0);
      if (!stepsStarted && (mode === 'feature' || mode === 'background' || mode === 'scenario')) continue;
      throw new Error(`${filename}: unsupported Gherkin line: ${line}`);
    }
    const step = { keyword: stepMatch[1], text: stepMatch[2].trim() };
    if (mode === 'background') feature.background.push(step);
    else if (mode === 'scenario' && scenario) scenario.steps.push(step);
    else throw new Error(`${filename}: step outside a scenario: ${line}`);
  }

  if (!feature.name) throw new Error(`${filename}: missing Feature title`);
  return feature;
}

export function isPending(feature, scenario) {
  const tags = [...(feature.tags || []), ...(scenario?.tags || [])];
  const filename = String(feature.filename || '').replaceAll('\\', '/');
  return tags.includes('@pending') || /\/pending\//.test(filename);
}
