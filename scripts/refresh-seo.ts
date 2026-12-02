// Refreshes seo/blog-posts.json and public/sitemap.xml from the published blog.
import { refreshSeoFiles } from "../plugins/staticPagesPlugin";

refreshSeoFiles().then((n) => console.log(`${n} pages in the SEO set`));
