const SVG_NS = 'http://www.w3.org/2000/svg'

export interface BrandLogoOptions {
  size?: number
  className?: string
  withFrame?: boolean
  partPrefix?: 'q' | 'kl'
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v)
  }
  return node
}

/**
 * Create the brand Quad-Gate Precision Aperture inline SVG Logo.
 */
export function createBrandLogoSvg(options: BrandLogoOptions = {}): SVGSVGElement {
  const { size = 20, className = 'rdt-brand-logo', withFrame = true, partPrefix = 'q' } = options

  const svg = createSvgEl('svg', {
    width: String(size),
    height: String(size),
    viewBox: '0 0 64 64',
    fill: 'none',
    'aria-hidden': 'true'
  })
  if (className) svg.setAttribute('class', className)

  if (withFrame) {
    svg.appendChild(
      createSvgEl('rect', {
        x: '4',
        y: '4',
        width: '56',
        height: '56',
        rx: '12',
        fill: '#090B10',
        stroke: '#1E293B',
        'stroke-width': '1'
      })
    )
  }

  svg.appendChild(
    createSvgEl('path', {
      class: `${partPrefix}-tl`,
      d: 'M14 18C14 15.7909 15.7909 14 18 14H29V24L24 29H14V18Z',
      fill: '#E2E8F0'
    })
  )
  svg.appendChild(
    createSvgEl('path', {
      class: `${partPrefix}-tr`,
      d: 'M35 14H46C48.2091 14 50 15.7909 50 18V29H40L35 24V14Z',
      fill: '#94A3B8'
    })
  )
  svg.appendChild(
    createSvgEl('path', {
      class: `${partPrefix}-bl`,
      d: 'M14 35H24L29 40V50H18C15.7909 50 14 48.2091 14 46V35Z',
      fill: '#94A3B8'
    })
  )
  svg.appendChild(
    createSvgEl('path', {
      class: `${partPrefix}-br`,
      d: 'M40 35H50V46C50 48.2091 48.2091 50 46 50H35V40L40 35Z',
      fill: 'var(--logo-accent, #3B82F6)'
    })
  )

  const coreGroup = createSvgEl('g', { class: `${partPrefix}-core` })
  coreGroup.appendChild(
    createSvgEl('rect', {
      x: '27.75',
      y: '27.75',
      width: '8.5',
      height: '8.5',
      rx: '1',
      transform: 'rotate(45 32 32)',
      fill: 'var(--logo-core, #38E8FF)'
    })
  )
  svg.appendChild(coreGroup)

  return svg
}
