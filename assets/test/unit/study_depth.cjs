const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
let factory;
const context = vm.createContext({ CustomEvent,
    Alpine: { data(name, value) { assert.equal(name, 'studyDepth'); factory = value; } } });
for (const file of ['modules/study/practice_depth.js', 'components/study_depth.js', 'modules/study/practice_scope.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js', file), 'utf8')
        .replace(/^export /gm, '').replace(/^\{[^}]+\};/gm, ''), context);
}
const values = new Map([['max_depth_example_0', '2']]), writes = [];
const storage = { getItem: key => values.get(key) ?? null,
    setItem(key, value) { values.set(key, String(value)); writes.push([key, String(value)]); } };
const model = context.createPracticeDepth({ storage, studyId: 'example' });
assert.equal(model.change({ type: 'enable', value: true }), false, 'No writes before chapter selection');
model.selectChapter(0, 5);
assert.equal(model.limit, Infinity, 'An old saved depth is inactive until enabled');
assert.equal(model.snapshot().depth, 2);
assert.equal(writes.length, 0);
values.set('max_depth_example_0_enabled', 'true');
model.selectChapter(0, 5);
assert.equal(model.limit, 2, 'Hydrated settings replace initial defaults without writes');
assert.equal(writes.length, 0);
model.change({ type: 'step', value: 1 });
assert.equal(model.limit, 3);
assert.equal(context.practiceDepthLimit(storage, 'example', 0), 3);
model.selectChapter(1, 8);
assert.equal(model.snapshot().enabled, false);
assert.equal(model.snapshot().depth, 8);
model.change({ type: 'enable', value: true });
assert.equal(model.limit, Infinity);
model.change({ type: 'depth', value: '2' });
assert.equal(values.get('max_depth_example_1'), '2');
assert.equal(values.get('max_depth_example_0'), '3', 'Chapter changes never overwrite another chapter');
model.selectChapter(0, 5);
assert.equal(model.limit, 3);
model.change({ type: 'depth', value: '99' });
assert.equal(values.get('max_depth_example_0'), '-1', 'The upper bound persists the existing maximum sentinel');
assert.equal(model.limit, Infinity);
assert.equal(context.practiceDepthLimit(storage, 'example', 0), Infinity);
model.selectChapter(0, 7);
assert.equal(model.snapshot().depth, 7, 'The maximum follows a growing repertoire');
model.change({ type: 'depth', value: '-20' });
assert.equal(model.limit, 1);
assert.equal(model.change({ type: 'step', value: -1 }), false);
for (const command of [undefined, {}, { type: 'depth', value: 'invalid' }, { type: 'depth', value: 1.5 },
    { type: 'enable', value: 'true' }, { type: 'step', value: 2 }]) assert.equal(model.change(command), false);
model.change({ type: 'enable', value: false });
assert.equal(model.limit, Infinity);
assert.equal(model.change({ type: 'depth', value: 2 }), false, 'Disabled controls cannot change saved depth');
assert.equal(values.get('max_depth_example_0'), '1', 'Disabling preserves the chosen depth');
const beforeReload = writes.length;
values.set('max_depth_example_2', 'invalid');
model.selectChapter(2, 4);
assert.equal(model.snapshot().depth, 4);
model.selectChapter(2, 1);
assert.equal(model.snapshot().depth, 1);
assert.equal(writes.length, beforeReload);
const snapshot = model.snapshot(); snapshot.depth = 50;
assert.equal(model.snapshot().depth, 1, 'Snapshots cannot mutate the model');

context.registerStudyDepth(context.Alpine);
const component = factory(), element = new EventTarget();
let effects = 0;
component.$dispatch = (name, detail) => element.dispatchEvent(new CustomEvent(name, { detail }));
element.addEventListener('study-depth-updated', event => component.update(event.detail));
component.change('enable', true);
assert.equal(component.ready, false);
const binding = context.bindStudyDepth(element, model, () => effects++);
binding.refresh(0, 5);
assert.equal(component.ready, true);
assert.equal(component.enabled, false);
assert.equal(effects, 0, 'Loading a chapter does not request training changes');
component.change('enable', true);
component.change('depth', '2');
assert.equal(component.depth, 2);
assert.equal(effects, 2);
component.change('depth', '2');
assert.equal(effects, 2, 'Input followed by change produces only one model change');
binding.refresh(1, 8);
assert.equal(component.depth, 2);
assert.equal(effects, 2);
binding.destroy();
component.change('depth', '3');
assert.equal(effects, 2, 'Disposing removes the command listener');
const bulkValues = new Map([
    ['max_depth_bulk_0', '2'], ['max_depth_bulk_0_enabled', 'true'],
    ['max_depth_bulk_1', '4'], ['max_depth_bulk_1_enabled', 'true'],
    ['max_depth_bulk_2', '-1'], ['max_depth_bulk_2_enabled', 'true'],
    ['max_depth_bulk_3', '2'], ['max_depth_bulk_3_enabled', 'false']
]);
const bulkStorage = { getItem: key => bulkValues.get(key) ?? null,
    setItem: (key, value) => bulkValues.set(key, String(value)) };
const bulk = context.createPracticeDepth({ storage: bulkStorage, studyId: 'bulk', chapterDepths: () => [8, 5, 3, 10] });
bulk.selectChapter(0, 8);
assert(bulk.change({ type: 'stepAll', value: 1 }));
assert.equal(bulk.snapshot().depth, 3, 'The selected chapter refreshes after bulk changes');
assert.equal(bulkValues.get('max_depth_bulk_1'), '-1', 'Increasing to the chapter maximum keeps maximum semantics');
assert.equal(bulkValues.get('max_depth_bulk_2'), '-1', 'Unlimited chapters stay unlimited');
assert.equal(bulkValues.get('max_depth_bulk_3'), '2', 'Disabled limits retain their saved depth');
assert.equal(bulk.change({ type: 'stepAll', value: 2 }), false);
assert(bulk.change({ type: 'stepAll', value: -1 }));
assert.equal(bulk.snapshot().depth, 2);
assert.equal(bulkValues.get('max_depth_bulk_1'), '4', 'Decreasing reverses an increase to the chapter maximum');
assert.equal(bulkValues.get('max_depth_bulk_2'), '2', 'Enabled limits at maximum depth can decrease');
assert.equal(bulkValues.get('max_depth_bulk_3'), '2', 'Global decreases leave disabled limits alone');
bulk.change({ type: 'depth', value: 6 });
assert(bulk.change({ type: 'applyAll' }));
assert.equal(bulkValues.get('max_depth_bulk_1'), '-1', 'Applying clamps to each chapter maximum');
assert.equal(bulkValues.get('max_depth_bulk_2'), '-1');
assert.equal(bulkValues.get('max_depth_bulk_3'), '6');
assert.equal(bulkValues.get('max_depth_bulk_3_enabled'), 'true');
assert.equal(bulk.change({ type: 'applyAll' }), false, 'Repeated apply is a no-op');
bulk.selectChapter(3, 10);
bulk.change({ type: 'depth', value: 4 });
assert.equal(bulkValues.get('max_depth_bulk_0'), '6', 'Individual edits remain independent after a bulk change');
bulk.change({ type: 'enable', value: false });
assert(bulk.change({ type: 'applyAll' }));
for (let chapter = 0; chapter < 4; chapter++) assert.equal(context.practiceDepthLimit(bulkStorage, 'bulk', chapter), Infinity);
assert.equal(bulkValues.get('max_depth_bulk_0'), '4', 'Applying a disabled setting also copies its saved numeric depth');

const bulkComponent = factory(), bulkElement = new EventTarget();
bulkComponent.$dispatch = (name, detail) => bulkElement.dispatchEvent(new CustomEvent(name, { detail }));
bulkElement.addEventListener('study-depth-updated', event => bulkComponent.update(event.detail));
let bulkEffects = 0;
const bulkBinding = context.bindStudyDepth(bulkElement, bulk, () => bulkEffects++);
bulkBinding.refresh(0, 8);
bulkComponent.change('enable', true);
bulkComponent.change('depth', '8');
bulkComponent.change('applyAll');
bulkEffects = 0;
bulkComponent.change('stepAll', -1);
assert.equal(bulkComponent.depth, 7, 'Bulk button commands refresh the visible depth from maximum');
assert.equal(bulkEffects, 1, 'A bulk decrease from maximum requests training changes');
assert.equal(bulkValues.get('max_depth_bulk_1'), '4');
assert.equal(bulkValues.get('max_depth_bulk_2'), '2');
assert.equal(bulkValues.get('max_depth_bulk_3'), '7');
bulkComponent.change('stepAll', 1);
assert.equal(bulkComponent.depth, 8);
assert.equal(bulkEffects, 2);
assert.equal(bulkValues.get('max_depth_bulk_1'), '-1');
assert.equal(bulkValues.get('max_depth_bulk_2'), '-1');
assert.equal(bulkValues.get('max_depth_bulk_3'), '8');
bulkBinding.destroy();
console.log('Study depth model, Alpine commands, hydration, chapters, bounds, scope compatibility and cleanup passed');
