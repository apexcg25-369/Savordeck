import { useState } from 'react';
import { Check, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useRecipeStore } from '../store/useRecipeStore';

export function GroceryListView() {
  const { groceries, addIngredientsToGroceries, toggleGroceryItem, removeGroceryItem, clearCheckedGroceries } =
    useRecipeStore();
  const [newItem, setNewItem] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    addIngredientsToGroceries([newItem.trim()], 'Quick Add');
    setNewItem('');
  };

  const checkedCount = groceries.filter((g) => g.checked).length;

  return (
    <div className="space-y-6 pb-20 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Grocery List</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Tap items as you drop them in your shopping cart
          </p>
        </div>
        {checkedCount > 0 && (
          <button
            type="button"
            onClick={clearCheckedGroceries}
            className="btn-platinum px-4 py-2.5 rounded-2xl text-sm font-bold text-rose-500 cursor-pointer"
          >
            Clear {checkedCount} Checked
          </button>
        )}
      </div>

      <form onSubmit={handleAdd} className="flex gap-2.5">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Add an item (e.g. Milk, Cilantro, Eggs)..."
          className="flex-1 px-4 py-3.5 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
        />
        <button
          type="submit"
          className="btn-steel-shimmer px-5 py-3.5 rounded-2xl font-bold text-base inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Add
        </button>
      </form>

      {groceries.length === 0 ? (
        <div className="sculpted-tray rounded-3xl p-10 text-center">
          <ShoppingCart className="w-12 h-12 mx-auto text-sky-500 mb-3 opacity-80" />
          <p className="font-bold text-lg">Your grocery list is empty</p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Open any recipe and tap <strong>Add to Groceries</strong>, or type an item above.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {groceries.map((item) => (
            <li
              key={item.id}
              className={`sculpted-card rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                item.checked ? 'opacity-55' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => toggleGroceryItem(item.id)}
                className="flex items-center gap-3.5 flex-1 text-left cursor-pointer"
              >
                <span
                  className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                    item.checked ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-sky-500/50'
                  }`}
                >
                  {item.checked && <Check className="w-4 h-4 stroke-[3]" />}
                </span>
                <div>
                  <div className={`font-semibold text-base ${item.checked ? 'line-through' : ''}`}>
                    {item.text}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {item.recipeTitle}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => removeGroceryItem(item.id)}
                aria-label="Remove item"
                className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
