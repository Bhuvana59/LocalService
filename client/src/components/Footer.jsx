import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

/**
 * Shared footer for public LocalFix pages.
 */
export default function Footer() {
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function loadCategories() {
      try {
        const response = await api.get('/categories');
        if (!ignore) setCategories(response.data?.categories || []);
      } catch (error) {
        if (!ignore) {
          setCategoriesError(
            error.response?.data?.message || 'Unable to load service categories.'
          );
        }
      } finally {
        if (!ignore) setCategoriesLoading(false);
      }
    }

    loadCategories();
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <footer className="bg-deep-blue text-on-deep-blue px-gutter-md sm:px-gutter-lg py-section mt-auto">
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl">
        <div className="flex flex-col gap-gutter-sm">
          <div className="inline-flex items-center gap-gutter-sm">
            <span className="w-9 h-9 rounded-md bg-light-surface-card text-deep-blue flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                home_repair_service
              </span>
            </span>
            <span className="font-headline text-headline-md text-on-deep-blue">
              LocalFix
            </span>
          </div>
          <p className="font-body text-body-md text-deep-blue-tint">
            Trusted local plumbers, electricians, carpenters, and home pros with upfront pricing.
          </p>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md text-on-deep-blue">Services</h3>
          <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-deep-blue-tint">
            {categoriesLoading ? (
              <li role="status">Loading categories…</li>
            ) : categoriesError ? (
              <li role="alert">{categoriesError}</li>
            ) : categories.length === 0 ? (
              <li>No service categories available.</li>
            ) : (
              categories.map((category) => (
                <li key={category.id}>
                  <Link
                    to={`/services?category=${encodeURIComponent(category.slug)}`}
                    className="hover:underline"
                  >
                    {category.name}
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md text-on-deep-blue">Company</h3>
          <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-deep-blue-tint">
            <li><Link to="/" className="hover:underline">How it works</Link></li>
            <li><Link to="/services" className="hover:underline">Browse Pros</Link></li>
            <li><Link to="/login" className="hover:underline">Become a Provider</Link></li>
          </ul>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md text-on-deep-blue">Support</h3>
          <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-deep-blue-tint">
            <li><Link to="/faq" className="hover:underline">FAQ</Link></li>
            <li><Link to="/contact" className="hover:underline">Contact us</Link></li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto mt-gutter-xl pt-gutter-lg border-t border-light-outline flex flex-col sm:flex-row items-center justify-between gap-gutter-sm font-label text-label-sm text-deep-blue-tint">
        <span>© {new Date().getFullYear()} LocalFix. All rights reserved.</span>
        <span>Built with React, Express &amp; Supabase</span>
      </div>
    </footer>
  );
}
