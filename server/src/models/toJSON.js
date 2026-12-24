// Shared schema option: API responses use `id` instead of `_id` and `__v`.
export const toJSON = {
  versionKey: false,
  transform(doc, json) {
    const { _id, ...fields } = json;
    return { id: _id.toString(), ...fields };
  },
};
