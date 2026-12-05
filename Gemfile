source "https://rubygems.org"

# Plain Jekyll 4 (not the github-pages gem) so custom _plugins/ and modern Sass work.
# The site is built and deployed by .github/workflows/jekyll.yml.
gem "jekyll", "~> 4.4"

group :jekyll_plugins do
  gem "jekyll-feed", "~> 0.18"
  gem "jekyll-seo-tag", "~> 2.9"
  gem "jekyll-sitemap", "~> 1.4"
end

group :test do
  gem "html-proofer", "~> 5.0"
end

# Ruby 3.4+ no longer bundles these by default.
gem "csv"
gem "base64"
gem "bigdecimal"
gem "logger"

platforms :windows, :jruby do
  gem "tzinfo", ">= 1", "< 3"
  gem "tzinfo-data"
end

gem "wdm", "~> 0.1", platforms: [:windows]
