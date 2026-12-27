import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'plist';
import { describe, expect, it } from 'vitest';

type WorkflowObject = { type: string; uid: string; config: Record<string, unknown> };
type Workflow = {
  objects: WorkflowObject[];
  connections: Record<string, { destinationuid: string }[]>;
  userconfigurationconfig?: { type: string; variable: string; label: string; config: Record<string, unknown> }[];
};

async function loadWorkflow(): Promise<Workflow> {
  const xml = await readFile(join(import.meta.dirname, '..', 'info.plist'), 'utf8');

  return parse(xml) as Workflow;
}

function targetsOf(workflow: Workflow, source: WorkflowObject | undefined): WorkflowObject[] {
  const connections = workflow.connections[source?.uid ?? ''] ?? [];

  return connections
    .map(({ destinationuid }) => workflow.objects.find(({ uid }) => uid === destinationuid))
    .filter((target): target is WorkflowObject => target !== undefined);
}

const ACTIONS = [
  { name: 'File Tools: Encrypt Zip', script: 'lock' },
  { name: 'File Tools: Decrypt Zip', script: 'unlock' },
  { name: 'File Tools: Remove Quarantine', script: 'quarantine' },
  { name: 'File Tools: Copy SHA-256', script: 'checksum' },
  { name: 'File Tools: Make Executable', script: 'executable' },
  { name: 'File Tools: Show Metadata', script: 'metadata' },
  { name: 'File Tools: Remove Metadata', script: 'clean' },
  { name: 'File Tools: Encrypt PDF', script: 'pdf-lock' },
  { name: 'File Tools: Decrypt PDF', script: 'pdf-unlock' },
  { name: 'File Tools: Change Password', script: 'change-password' },
  { name: 'File Tools: Sign PDF', script: 'pdf-sign' },
  { name: 'File Tools: Check Signatures', script: 'signatures' },
];

function findTrigger(workflow: Workflow, name: string): WorkflowObject | undefined {
  const triggers = workflow.objects.filter(({ type }) => type === 'alfred.workflow.trigger.universalaction');

  return triggers.find(({ config }) => config['name'] === name);
}

describe('info.plist', () => {
  it('should offer exactly the known actions', async () => {
    const workflow = await loadWorkflow();
    const triggers = workflow.objects.filter(({ type }) => type === 'alfred.workflow.trigger.universalaction');
    const names = triggers.map(({ config }) => config['name']);

    expect(names).toEqual(ACTIONS.map(({ name }) => name));
  });

  it.each(ACTIONS)(
    'should offer $name for files, so it shows in the action menu for a Finder selection',
    async ({ name }) => {
      const workflow = await loadWorkflow();
      const trigger = findTrigger(workflow, name);

      expect(trigger?.config).toEqual({
        acceptsfiles: true,
        acceptsmulti: 1,
        acceptstext: false,
        acceptsurls: false,
        name,
      });
    },
  );

  it.each(ACTIONS)(
    'should hand every selected file to the $script script as its own argument',
    async ({ name, script }) => {
      const workflow = await loadWorkflow();
      const trigger = findTrigger(workflow, name);
      const targets = targetsOf(workflow, trigger);

      expect(targets).toHaveLength(1);
      expect(targets[0]?.type).toBe('alfred.workflow.action.script');
      expect(targets[0]?.config).toMatchObject({
        type: 11,
        scriptargtype: 1,
        concurrently: false,
        script: `./esbuild/assets/run-node.sh esbuild/${script}.js "$@"`,
      });
    },
  );

  it.each(ACTIONS)(
    'should post the $script output as a notification only when there is one, so a cancel stays silent',
    async ({ name }) => {
      const workflow = await loadWorkflow();
      const trigger = findTrigger(workflow, name);
      const [script] = targetsOf(workflow, trigger);
      const targets = targetsOf(workflow, script);

      expect(targets).toHaveLength(1);
      expect(targets[0]?.type).toBe('alfred.workflow.output.notification');
      expect(targets[0]?.config).toMatchObject({
        text: '{query}',
        onlyshowifquerypopulated: true,
        title: 'File Tools',
      });
    },
  );

  it('should offer Hide file names as a setting that starts off', async () => {
    const workflow = await loadWorkflow();
    const settings = workflow.userconfigurationconfig ?? [];

    expect(settings).toHaveLength(3);
    expect(settings[0]).toMatchObject({
      type: 'checkbox',
      variable: 'hide_file_names',
      label: 'Hide file names',
      config: { default: false },
    });
  });

  it('should offer the signing certificate as an optional file, since only Sign PDF needs it', async () => {
    const workflow = await loadWorkflow();
    const settings = workflow.userconfigurationconfig ?? [];

    expect(settings[1]).toMatchObject({
      type: 'filepicker',
      variable: 'signing_certificate',
      label: 'Signing certificate',
      config: { default: '', filtermode: 2, required: false },
    });
  });

  it('should offer the revocation check as a setting that starts on', async () => {
    const workflow = await loadWorkflow();
    const settings = workflow.userconfigurationconfig ?? [];

    expect(settings[2]).toMatchObject({
      type: 'checkbox',
      variable: 'check_revocation',
      label: 'Revocation check',
      config: { default: true },
    });
  });

  it('should carry no keyword search list and no updater objects', async () => {
    const workflow = await loadWorkflow();
    const types = workflow.objects.map(({ type }) => type);
    const uids = workflow.objects.map(({ uid }) => uid);

    expect(types).not.toContain('alfred.workflow.input.scriptfilter');
    expect(uids.filter((uid) => uid.startsWith('__fast-alfred_managed__'))).toEqual([]);
  });
});
