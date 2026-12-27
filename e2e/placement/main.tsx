import { useEffect, useState } from 'react';
import { loadScenario } from '../../src/core/scenario/loadScenario';
import { scenarioFiles } from '../../src/ui/scenarioFiles';
import { loadProgress } from '../../src/ui/training/keepTraining';
import { PlacementTest } from '../../src/ui/training/PlacementTest';
import { mount } from '../../src/ui/mount';

// The placement test alone, only in `npm run dev`: the build has index.html as its one page. With
// ?progress, only what the Training would start with.

const loaded = loadScenario(scenarioFiles, 'training');
if (!loaded.ok || loaded.scenario.run !== 'training') throw new Error('The Training did not load');
const { scenario } = loaded;

function Page() {
  const [isDone, setIsDone] = useState(new URLSearchParams(location.search).has('progress'));
  const finish = () => {
    // Each call leaves a mark, because it must come only once.
    document.body.append(document.createElement('hr'));
    setIsDone(true);
  };
  return isDone ? <Progress /> : <PlacementTest scenario={scenario} onDone={finish} />;
}

function Progress() {
  const [known, setKnown] = useState('');
  useEffect(() => {
    void loadProgress(scenario).then((progress) => setKnown(JSON.stringify(progress)));
  }, []);
  return <output>{known}</output>;
}

mount(<Page />);
