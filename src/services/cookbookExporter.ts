import type { Recipe, RecipeBook } from '../types/recipe';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a self-contained, printable HTML Recipe Book with clickable links back to every original post.
 */
export function exportCookbookToHtml(book: RecipeBook, recipes: Recipe[]): void {
  const cards = recipes
    .map(
      (r) => `
    <article class="recipe">
      <div class="recipe-head">
        <div>
          <span class="pill">${escapeHtml(r.platform.toUpperCase())} &middot; ${escapeHtml(r.category)}</span>
          <h2>${escapeHtml(r.title)}</h2>
          <p class="meta">By ${escapeHtml(r.creator || r.sourceSite)} ${r.totalTime ? `&middot; ${escapeHtml(r.totalTime)}` : ''} ${r.servings ? `&middot; Serves ${escapeHtml(r.servings)}` : ''}</p>
        </div>
        <a class="source-btn" href="${escapeHtml(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open Original Recipe &rarr;</a>
      </div>
      <div class="cols">
        <div>
          <h3>Ingredients</h3>
          <ul>${r.ingredients.map((i) => `<li>${escapeHtml(i)}</li>`).join('') || '<li>See original recipe link</li>'}</ul>
        </div>
        <div>
          <h3>Directions</h3>
          <ol>${r.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('') || '<li>Watch or read steps at the original link above.</li>'}</ol>
        </div>
      </div>
      <p class="link-foot">Original Link: <a href="${escapeHtml(r.sourceUrl)}">${escapeHtml(r.sourceUrl)}</a></p>
    </article>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(book.name)} — SavorDeck Cookbook</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #0f172a; max-width: 860px; margin: 0 auto; padding: 32px 20px; line-height: 1.55; }
  header { text-align: center; padding: 32px 24px; border-radius: 20px; background: linear-gradient(135deg, #0f172a, #0284c7); color: #fff; margin-bottom: 28px; }
  header h1 { margin: 8px 0 6px; font-size: 32px; }
  header p { margin: 0; opacity: 0.9; }
  .recipe { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; margin-bottom: 20px; page-break-inside: avoid; }
  .recipe-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 16px; }
  .pill { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; padding: 3px 10px; border-radius: 999px; background: #e0f2fe; color: #0369a1; }
  h2 { margin: 6px 0 4px; font-size: 22px; }
  .meta { margin: 0; font-size: 14px; color: #475569; }
  .source-btn { display: inline-block; padding: 10px 14px; border-radius: 10px; background: #0284c7; color: #fff; text-decoration: none; font-weight: 600; font-size: 13px; }
  .cols { display: grid; grid-template-columns: 1fr 1.4fr; gap: 24px; }
  @media (max-width: 640px) { .cols { grid-template-columns: 1fr; } }
  h3 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em; color: #0284c7; margin: 0 0 8px; }
  ul, ol { margin: 0; padding-left: 20px; }
  li { margin-bottom: 6px; }
  .link-foot { margin: 16px 0 0; font-size: 12px; color: #64748b; word-break: break-all; }
  .link-foot a { color: #0284c7; }
</style>
</head>
<body>
  <header>
    <div style="font-size: 44px">${escapeHtml(book.emoji)}</div>
    <h1>${escapeHtml(book.name)}</h1>
    <p>${escapeHtml(book.description || 'Curated Recipe Book created in SavorDeck')} &middot; ${recipes.length} Recipes</p>
  </header>
  ${cards}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${book.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-cookbook.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportFullBackupJson(books: RecipeBook[], recipes: Recipe[]): void {
  const payload = {
    app: 'SavorDeck',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    books,
    recipes,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `savordeck-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
