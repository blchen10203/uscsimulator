const get = async (name) => {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
  if (!res.ok) throw new Error(`Could not load ${name}.json (${res.status})`);
  return res.json();
};

export async function loadWorld() {
  const [buildings, ground, trees, areas] = await Promise.all(['buildings', 'ground', 'trees', 'areas'].map(get));
  return { buildings: buildings.buildings, styles: buildings.styles || {}, ground, trees, areas: areas.areas };
}
