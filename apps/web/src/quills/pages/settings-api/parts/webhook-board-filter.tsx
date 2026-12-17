import { useTranslation } from "react-i18next";
export function WebhookBoardFilter({
  boards,
  ids,
}: {
  boards: readonly { id: string; name: string }[];
  ids: string[];
}) {
  const { t } = useTranslation("quills");
  return (
    <fieldset>
      <legend className="font-medium">{t("hooks.boards")}</legend>
      {boards.map((board) => (
        <label key={board.id} className="flex items-center gap-2 py-1">
          <input
            type="checkbox"
            name="board"
            value={board.id}
            defaultChecked={ids.includes(board.id)}
          />
          {board.name}
        </label>
      ))}
      {ids
        ?.filter((id) => !boards.some((board) => board.id === id))
        .map((id) => (
          <label className="flex items-center gap-2" key={id}>
            <input name="board" type="checkbox" value={id} defaultChecked />
            {id}
          </label>
        ))}
    </fieldset>
  );
}
