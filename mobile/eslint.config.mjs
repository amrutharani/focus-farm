import expo from 'eslint-config-expo/flat.js';
export default [...expo,{ignores:['generated/**','WebGarden.legacy.tsx']},{rules:{'import/extensions':'off','@typescript-eslint/no-require-imports':'off'}}];
