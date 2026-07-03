import React from 'react';

interface ServiceCard {
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  features: string[];
  badge: string;
  badgeColor: string;
}

const services: ServiceCard[] = [
  {
    icon: '&#128752;',
    title: 'Satellite Water Monitoring',
    subtitle: 'Sentinel-2 · 10m resolution · 5-day revisit',
    description:
      'Continuous monitoring of lake health using ESA Sentinel-2 imagery processed through Google Earth Engine. Track NDWI, turbidity, algal bloom risk, and sediment loads across any water body in India.',
    features: [
      'NDWI, BGA, TSS, Turbidity indices',
      'Cloud-filtered monthly composites',
      'Automated alert thresholds',
      'Historical trend analysis (2017–present)',
    ],
    badge: 'Operational',
    badgeColor: 'bg-green-500/20 text-green-400 border-green-500/30',
  },
  {
    icon: '&#128200;',
    title: 'Bathymetry & Volume Estimation',
    subtitle: 'ASV Survey + Satellite fusion',
    description:
      'Combine autonomous surface vehicle (ASV) sonar surveys with multi-spectral satellite data to generate high-resolution lake bathymetry, water volume (MCM), and sedimentation rate models.',
    features: [
      'Sub-meter depth mapping via ASV',
      'Volume estimation in MCM',
      'Sedimentation change detection',
      'Dredging prioritization maps',
    ],
    badge: 'Premium',
    badgeColor: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  },
  {
    icon: '&#127758;',
    title: 'NGO / CSR Impact Reporting',
    subtitle: 'BRSR · ESG · UN SDG 6 certified',
    description:
      'Turn satellite measurements into verified impact narratives for corporate CSR, ESG reporting, and development funding. Generate quarterly impact reports with before/after comparisons and independent satellite validation.',
    features: [
      'Quarterly NDWI improvement certificates',
      'BRSR-aligned impact metrics',
      'Carbon & water credit potential',
      'Stakeholder presentation decks',
    ],
    badge: 'Advisory',
    badgeColor: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  },
];

const ProductShowcase: React.FC = () => {
  return (
    <section className="bg-slate-900/50 border-t border-slate-700/50 px-6 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-sky-500/10 border border-sky-500/20 rounded-full px-4 py-1 mb-4">
            <span className="text-sky-400 text-xs font-semibold uppercase tracking-wider">WRI Services</span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">
            Water Resource Intelligence for India
          </h2>
          <p className="text-slate-400 text-sm max-w-2xl mx-auto">
            The World Resources Institute uses satellite remote sensing, autonomous surveys, and AI
            to provide actionable intelligence on freshwater bodies across South Asia — supporting
            conservation, CSR accountability, and policy decisions.
          </p>
        </div>

        {/* Service cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {services.map((service) => (
            <div
              key={service.title}
              className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6 hover:border-sky-500/40 transition-all group"
            >
              <div className="flex items-start justify-between mb-4">
                <span
                  className="text-3xl"
                  dangerouslySetInnerHTML={{ __html: service.icon }}
                />
                <span
                  className={`text-xs font-semibold border px-2 py-1 rounded-full ${service.badgeColor}`}
                >
                  {service.badge}
                </span>
              </div>

              <h3 className="text-base font-bold text-white mb-1 group-hover:text-sky-400 transition-colors">
                {service.title}
              </h3>
              <p className="text-xs text-sky-400 mb-3 font-medium">{service.subtitle}</p>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">{service.description}</p>

              <ul className="space-y-2">
                {service.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-xs text-slate-300">
                    <span className="text-sky-400 mt-0.5 flex-shrink-0">&#10003;</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        <div className="mt-8 text-center">
          <p className="text-slate-400 text-sm">
            Interested in monitoring your lake?{' '}
            <a
              href="https://www.wri.org/india"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 hover:text-sky-300 underline"
            >
              Contact WRI India
            </a>{' '}
            or write to{' '}
            <a
              href="mailto:india@wri.org"
              className="text-sky-400 hover:text-sky-300 underline"
            >
              india@wri.org
            </a>
          </p>
          <p className="text-slate-600 text-xs mt-3">
            Built with Sentinel-2 · Google Earth Engine · React · Vite · Claude AI
          </p>
        </div>
      </div>
    </section>
  );
};

export default ProductShowcase;
