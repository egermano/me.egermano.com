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
    response: [
      // The Azion CLI uploads objects to Object Storage without a
      // Content-Type header, so everything except .txt/.json/.png is stored
      // as application/octet-stream and browsers download pages instead of
      // rendering them. These response rules enforce the correct header at
      // the edge. (A deploy-time script, scripts/fix-object-content-types.sh,
      // also rewrites the stored metadata as a second layer of defense.)
      {
        name: 'Content-Type for HTML',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '(index\\.html|\\.html?)$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: text/html']
        }
      },
      {
        name: 'Content-Type for CSS',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.css$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: text/css']
        }
      },
      {
        name: 'Content-Type for JavaScript',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.(js|mjs)$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: text/javascript']
        }
      },
      {
        name: 'Content-Type for JSON and source maps',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.(json|map)$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: application/json']
        }
      },
      {
        name: 'Content-Type for SVG',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.svg$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: image/svg+xml']
        }
      },
      {
        name: 'Content-Type for RSS',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.rss$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: application/rss+xml']
        }
      },
      {
        name: 'Content-Type for XML',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.xml$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: application/xml']
        }
      },
      {
        name: 'Content-Type for web manifests',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.webmanifest$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: application/manifest+json']
        }
      },
      {
        name: 'Content-Type for WOFF2',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.woff2$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: font/woff2']
        }
      },
      {
        name: 'Content-Type for WOFF',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.woff$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: font/woff']
        }
      },
      {
        name: 'Content-Type for TTF and OTF',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.(ttf|otf)$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: font/ttf']
        }
      },
      {
        name: 'Content-Type for PNG',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.png$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: image/png']
        }
      },
      {
        name: 'Content-Type for JPEG',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.jpe?g$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: image/jpeg']
        }
      },
      {
        name: 'Content-Type for GIF',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.gif$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: image/gif']
        }
      },
      {
        name: 'Content-Type for WebP and AVIF',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.(webp|avif)$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: image/webp']
        }
      },
      {
        name: 'Content-Type for ICO',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.ico$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: image/x-icon']
        }
      },
      {
        name: 'Content-Type for PDF',
        active: true,
        criteria: [
          {
            variable: '${uri}',
            operator: 'matches',
            conditional: 'if',
            inputValue: '\\.pdf$'
          }
        ],
        behavior: {
          filterHeader: 'Content-Type',
          setHeaders: ['Content-Type: application/pdf']
        }
      }
    ]
  }
}
