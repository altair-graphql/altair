import { altairConfigOptionsSchema } from 'altair-graphql-core/build/config/options.schema';
import getAltairHtml from './get-altair-html';
import type { AltairConfigOptions } from 'altair-graphql-core/build/config/options';
import escapeHtml from 'escape-html';
import serialize from 'serialize-javascript';

export interface RenderOptions extends AltairConfigOptions {
  /**
   * URL to be used as a base for relative URLs
   */
  baseURL?: string;

  /**
   * Whether to render the initial options in a seperate javascript file or not.
   * Use this to be able to enforce strict CSP rules.
   * @default false
   */
  serveInitialOptionsInSeperateRequest?: boolean | string;
}

/**
 * Render Altair Initial options as a string using the provided renderOptions
 * @param renderOptions
 * @deprecated Use renderInitSnippet instead
 */
export const renderInitialOptions = (options: RenderOptions = {}) => {
  return renderInitSnippet(options);
};

/**
 * Render Altair init JS snippet as a string using the provided renderOptions
 * @param renderOptions
 */
export const renderInitSnippet = (options: RenderOptions = {}) => {
  const indent = 4;
  return `\n${' '.repeat(indent)}AltairGraphQL.init(${getRenderedAltairOpts(options, indent)}\n${' '.repeat(indent)});\n`;
};

/**
 * Render Altair as a string using the provided renderOptions
 * @param renderOptions
 */
export const renderAltair = (options: RenderOptions = {}) => {
  const altairHtml = getAltairHtml();
  const initialOptions = renderInitSnippet(options);
  const baseURL = options.baseURL || './';
  if (options.serveInitialOptionsInSeperateRequest) {
    if (!options.cspNonce) {
      // When using cspNonce, the initial options must be inlined to avoid CSP issues
      // because loading a the script in a separate request will likely cause a new CSP nonce to be generated
      // which will not match the original nonce used in the main HTML file
      // and thus the script will be blocked by the browser.
      const scriptName =
        typeof options.serveInitialOptionsInSeperateRequest === 'string'
          ? options.serveInitialOptionsInSeperateRequest
          : 'initial_options.js';
      return altairHtml
        .replace(/<base.*>/, `<base href="${escapeHtml(baseURL)}">`)
        .replace('<style>', `<style nonce="${escapeHtml(options.cspNonce ?? '')}">`)
        .replace(
          '</body>',
          () =>
            `<script type="module" nonce="${escapeHtml(
              options.cspNonce ?? ''
            )}" src="${scriptName.replace(/["'<>=]/g, '')}"></script></body>`
        );
    }
  }

  return altairHtml
    .replace(/<base.*>/, `<base href="${escapeHtml(baseURL)}">`)
    .replace('<style>', `<style nonce="${escapeHtml(options.cspNonce ?? '')}">`)
    .replace(
      '</body>',
      () =>
        `<script type="module" nonce="${escapeHtml(
          options.cspNonce ?? ''
        )}">${initialOptions}</script></body>`
    );
};

const getRenderedAltairOpts = (renderOptions: RenderOptions, indent = 0) => {
  const opts = altairConfigOptionsSchema.parse(renderOptions);
  return serialize(opts, { space: indent });
};

export const isSandboxFrame = (path: string) => {
  return path.split(/[\\/]/).includes('iframe-sandbox');
};

export const SANDBOX_FRAME_CSP = 'sandbox allow-scripts';

export { getDistDirectory } from './get-dist';
export { getAltairHtml };

export default renderAltair;
