/**
 * This file was automatically generated based on your preset configuration.
 *
 * For better type checking and IntelliSense:
 * 1. Install azion as dev dependency:
 *    npm install -D azion
 *
 * 2. Use defineConfig:
 *    import { defineConfig } from 'azion'
 *
 * 3. Replace the configuration with defineConfig:
 *    export default defineConfig({
 *      // Your configuration here
 *    })
 *
 * For more configuration options, visit:
 * https://github.com/aziontech/lib/tree/main/packages/config
 */

// Object Storage serves files as application/octet-stream (the CLI does not
// store their type), so the edge sets the Content-Type from the URL extension.
// An extension missing from this list is served as octet-stream.
const contentTypes = [
  // Also matches URLs without an extension ("/", "/about"), served as index.html
  ['HTML', '(\\.html?|(^|/)[^./]*)$', 'text/html; charset=utf-8'],
  ['CSS', '\\.css$', 'text/css; charset=utf-8'],
  ['JavaScript', '\\.m?js$', 'text/javascript; charset=utf-8'],
  ['JSON', '\\.(json|map)$', 'application/json'],
  ['XML', '\\.xml$', 'application/xml'],
  ['SVG', '\\.svg$', 'image/svg+xml'],
  ['ICO', '\\.ico$', 'image/x-icon'],
  ['PNG', '\\.png$', 'image/png'],
  ['JPEG', '\\.jpe?g$', 'image/jpeg'],
  ['GIF', '\\.gif$', 'image/gif'],
  ['WebP', '\\.webp$', 'image/webp'],
  ['AVIF', '\\.avif$', 'image/avif'],
  ['WOFF', '\\.woff$', 'font/woff'],
  ['WOFF2', '\\.woff2$', 'font/woff2'],
  ['TTF', '\\.ttf$', 'font/ttf'],
  ['EOT', '\\.eot$', 'application/vnd.ms-fontobject'],
  ['PDF', '\\.pdf$', 'application/pdf']
]

const contentTypeRules = contentTypes.map(([label, pattern, type]) => ({
  name: `Content-Type for ${label}`,
  description: '',
  active: true,
  criteria: [
    {
      variable: '${uri}',
      operator: 'matches',
      conditional: 'if',
      inputValue: pattern
    }
  ],
  // Order matters: remove the stored header, then add the right one.
  behavior: {
    filterHeader: 'Content-Type',
    setHeaders: [`Content-Type: ${type}`]
  }
}))

export default {
  build: {
    preset: 'astro',
    polyfills: true
  },
  origin: [
    {
      name: 'origin-storage-default',
      type: 'object_storage',
      prefix: ''
    }
  ],
  functions: [
    {
      name: 'handler',
      path: '.edge/worker.js',
      args: {}
    }
  ],
  rules: {
    request: [
      {
        name: 'Set Storage Origin for All Requests',
        description: '',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '^\\/'
          }
        ],
        behavior: {
          setOrigin: {
            name: 'origin-storage-default',
            type: 'object_storage'
          }
        }
      },
      {
        name: 'Deliver Static Assets',
        description: '',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue:
              '.(css|js|ttf|woff|woff2|pdf|svg|jpg|jpeg|gif|bmp|png|ico|mp4|json|xml|html)$'
          }
        ],
        behavior: {
          setOrigin: {
            name: 'origin-storage-default',
            type: 'object_storage'
          }
        }
      },
      {
        name: 'Redirect to index.html',
        description: '',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '.*/$'
          }
        ],
        behavior: {
          rewrite: '${uri}index.html'
        }
      },
      {
        name: 'Redirect to index.html for Subpaths',
        description: '',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '^(?!.*\\/$)(?![\\s\\S]*\\.[a-zA-Z0-9]+$).*'
          }
        ],
        behavior: {
          rewrite: '${uri}/index.html'
        }
      }
    ],
    response: contentTypeRules
  }
}