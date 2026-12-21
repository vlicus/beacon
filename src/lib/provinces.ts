type Province = { label: string; code: string; aliases: readonly string[] }

/**
 * Lowercase, no accents, and every run of punctuation or spaces as one space: "L'Hospitalet" → "l hospitalet".
 * The form the aliases are written in, and the one scraper/ats/rules.ts compares any board text in.
 */
export function normalize(text: string) {
	return text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
}

/**
 * Spain's 50 provinces plus Ceuta and Melilla, in the order of their Spanish name. The id goes in the URL
 * (`?province=a-coruna`), so it never changes once published.
 *
 * `code` is the INE code, the first two digits of the province's postal codes.
 *
 * `aliases` are the names a job board may write for a place in the province: the province and its capital in
 * Spanish, English and the co-official language, the region when it holds only this province, and towns with
 * tech offices. They are written normalized (lowercase, no accents, punctuation as a space), the form the place
 * rules in scraper/ats/rules.ts compare them in. Region names that span several provinces live there instead.
 */
export const PROVINCES = {
	'a-coruna': {
		label: 'A Coruña',
		code: '15',
		aliases: ['a coruna', 'la coruna', 'coruna', 'corunna', 'santiago de compostela', 'compostela', 'ferrol', 'oleiros', 'arteixo', 'culleredo']
	},
	alava: { label: 'Álava', code: '01', aliases: ['alava', 'araba', 'vitoria', 'gasteiz', 'vitoria gasteiz', 'llodio', 'laudio', 'amurrio'] },
	albacete: { label: 'Albacete', code: '02', aliases: ['albacete', 'hellin'] },
	alicante: {
		label: 'Alicante',
		code: '03',
		aliases: [
			'alicante',
			'alacant',
			'elche',
			'elx',
			'benidorm',
			'torrevieja',
			'alcoy',
			'alcoi',
			'orihuela',
			'san vicente del raspeig',
			'sant vicent del raspeig'
		]
	},
	almeria: { label: 'Almería', code: '04', aliases: ['almeria', 'roquetas de mar', 'el ejido'] },
	asturias: {
		label: 'Asturias',
		code: '33',
		aliases: ['asturias', 'principado de asturias', 'oviedo', 'gijon', 'xixon', 'aviles', 'langreo', 'mieres', 'siero']
	},
	avila: { label: 'Ávila', code: '05', aliases: ['avila'] },
	badajoz: { label: 'Badajoz', code: '06', aliases: ['badajoz', 'merida', 'don benito', 'almendralejo'] },
	barcelona: {
		label: 'Barcelona',
		code: '08',
		aliases: [
			'barcelona',
			'bcn',
			'sant cugat',
			'sant cugat del valles',
			'l hospitalet',
			'l hospitalet de llobregat',
			'hospitalet de llobregat',
			'terrassa',
			'sabadell',
			'badalona',
			'mataro',
			'granollers',
			'cornella',
			'cornella de llobregat',
			'el prat de llobregat',
			'sant joan despi',
			'castelldefels',
			'viladecans',
			'sant boi de llobregat',
			'rubi',
			'cerdanyola',
			'cerdanyola del valles',
			'esplugues de llobregat',
			'manresa',
			'vic',
			'igualada',
			'vilanova i la geltru',
			'sitges',
			'martorell',
			'barbera del valles',
			'sant adria de besos',
			'santa coloma de gramenet',
			'mollet del valles',
			'sant just desvern',
			'viladecavalls',
			'vacarisses',
			'castellet i la gornal',
			'la gornal'
		]
	},
	bizkaia: {
		label: 'Bizkaia',
		code: '48',
		aliases: [
			'bizkaia',
			'vizcaya',
			'biscay',
			'bilbao',
			'bilbo',
			'barakaldo',
			'getxo',
			'leioa',
			'derio',
			'zamudio',
			'basauri',
			'portugalete',
			'sestao',
			'erandio',
			'galdakao'
		]
	},
	burgos: { label: 'Burgos', code: '09', aliases: ['burgos', 'miranda de ebro', 'aranda de duero'] },
	caceres: { label: 'Cáceres', code: '10', aliases: ['caceres', 'plasencia'] },
	cadiz: {
		label: 'Cádiz',
		code: '11',
		aliases: [
			'cadiz',
			'jerez',
			'jerez de la frontera',
			'algeciras',
			'el puerto de santa maria',
			'chiclana',
			'chiclana de la frontera',
			'la linea de la concepcion',
			'sanlucar de barrameda',
			'puerto real'
		]
	},
	cantabria: { label: 'Cantabria', code: '39', aliases: ['cantabria', 'santander', 'torrelavega'] },
	castellon: {
		label: 'Castellón',
		code: '12',
		aliases: ['castellon', 'castello', 'castellon de la plana', 'castello de la plana', 'vila real', 'villarreal', 'vinaros']
	},
	ceuta: { label: 'Ceuta', code: '51', aliases: ['ceuta'] },
	'ciudad-real': { label: 'Ciudad Real', code: '13', aliases: ['ciudad real', 'puertollano'] },
	cordoba: { label: 'Córdoba', code: '14', aliases: ['cordoba', 'lucena'] },
	cuenca: { label: 'Cuenca', code: '16', aliases: ['cuenca'] },
	gipuzkoa: {
		label: 'Gipuzkoa',
		code: '20',
		aliases: [
			'gipuzkoa',
			'guipuzcoa',
			'donostia',
			'san sebastian',
			'irun',
			'eibar',
			'errenteria',
			'zarautz',
			'arrasate',
			'mondragon',
			'hernani',
			'beasain',
			'lasarte'
		]
	},
	girona: { label: 'Girona', code: '17', aliases: ['girona', 'gerona', 'figueres', 'blanes', 'lloret de mar'] },
	granada: { label: 'Granada', code: '18', aliases: ['granada', 'motril', 'armilla'] },
	guadalajara: { label: 'Guadalajara', code: '19', aliases: ['guadalajara', 'azuqueca de henares'] },
	huelva: { label: 'Huelva', code: '21', aliases: ['huelva'] },
	huesca: { label: 'Huesca', code: '22', aliases: ['huesca', 'monzon', 'jaca', 'barbastro'] },
	'illes-balears': {
		label: 'Illes Balears',
		code: '07',
		aliases: [
			'illes balears',
			'islas baleares',
			'baleares',
			'balears',
			'balearic islands',
			'mallorca',
			'majorca',
			'palma',
			'palma de mallorca',
			'ibiza',
			'eivissa',
			'menorca',
			'minorca',
			'mahon',
			'mao',
			'manacor',
			'calvia',
			'llucmajor'
		]
	},
	jaen: { label: 'Jaén', code: '23', aliases: ['jaen', 'linares', 'ubeda'] },
	'la-rioja': { label: 'La Rioja', code: '26', aliases: ['la rioja', 'logrono', 'calahorra'] },
	'las-palmas': {
		label: 'Las Palmas',
		code: '35',
		aliases: ['las palmas', 'las palmas de gran canaria', 'gran canaria', 'lanzarote', 'fuerteventura', 'arrecife', 'telde', 'puerto del rosario']
	},
	leon: { label: 'León', code: '24', aliases: ['leon', 'ponferrada', 'san andres del rabanedo'] },
	lleida: { label: 'Lleida', code: '25', aliases: ['lleida', 'lerida'] },
	lugo: { label: 'Lugo', code: '27', aliases: ['lugo'] },
	madrid: {
		label: 'Madrid',
		code: '28',
		aliases: [
			'madrid',
			'comunidad de madrid',
			'alcobendas',
			'la moraleja',
			'las rozas',
			'las rozas de madrid',
			'pozuelo',
			'pozuelo de alarcon',
			'aravaca',
			'tres cantos',
			'getafe',
			'leganes',
			'alcala de henares',
			'mostoles',
			'fuenlabrada',
			'alcorcon',
			'majadahonda',
			'boadilla',
			'boadilla del monte',
			'san sebastian de los reyes',
			'torrejon de ardoz',
			'rivas',
			'rivas vaciamadrid',
			'coslada',
			'san fernando de henares',
			'arganda del rey',
			'collado villalba',
			'villaviciosa de odon',
			'parla',
			'aranjuez',
			'valdemoro',
			'colmenar viejo'
		]
	},
	malaga: {
		label: 'Málaga',
		code: '29',
		aliases: [
			'malaga',
			'marbella',
			'estepona',
			'fuengirola',
			'torremolinos',
			'benalmadena',
			'mijas',
			'velez malaga',
			'antequera',
			'rincon de la victoria',
			'alhaurin de la torre'
		]
	},
	melilla: { label: 'Melilla', code: '52', aliases: ['melilla'] },
	murcia: { label: 'Murcia', code: '30', aliases: ['murcia', 'region de murcia', 'cartagena', 'lorca', 'molina de segura'] },
	navarra: {
		label: 'Navarra',
		code: '31',
		aliases: ['navarra', 'nafarroa', 'navarre', 'pamplona', 'iruna', 'tudela', 'burlada', 'baranain', 'zizur mayor']
	},
	ourense: { label: 'Ourense', code: '32', aliases: ['ourense', 'orense'] },
	palencia: { label: 'Palencia', code: '34', aliases: ['palencia'] },
	pontevedra: { label: 'Pontevedra', code: '36', aliases: ['pontevedra', 'vigo', 'nigran', 'vilagarcia de arousa', 'redondela'] },
	salamanca: { label: 'Salamanca', code: '37', aliases: ['salamanca', 'bejar'] },
	'santa-cruz-de-tenerife': {
		label: 'Santa Cruz de Tenerife',
		code: '38',
		aliases: ['santa cruz de tenerife', 'tenerife', 'san cristobal de la laguna', 'la palma', 'la gomera', 'el hierro', 'adeje', 'arona', 'puerto de la cruz']
	},
	segovia: { label: 'Segovia', code: '40', aliases: ['segovia'] },
	sevilla: {
		label: 'Sevilla',
		code: '41',
		aliases: ['sevilla', 'seville', 'dos hermanas', 'alcala de guadaira', 'utrera', 'mairena del aljarafe', 'tomares', 'la rinconada', 'ecija']
	},
	soria: { label: 'Soria', code: '42', aliases: ['soria'] },
	tarragona: { label: 'Tarragona', code: '43', aliases: ['tarragona', 'reus', 'salou', 'tortosa', 'cambrils'] },
	teruel: { label: 'Teruel', code: '44', aliases: ['teruel', 'alcaniz'] },
	toledo: { label: 'Toledo', code: '45', aliases: ['toledo', 'talavera de la reina'] },
	valencia: {
		label: 'Valencia',
		code: '46',
		aliases: [
			'valencia',
			'paterna',
			'gandia',
			'torrent',
			'sagunto',
			'sagunt',
			'burjassot',
			'manises',
			'mislata',
			'alzira',
			'massanassa',
			'albuixech',
			'almussafes',
			'bunol'
		]
	},
	valladolid: { label: 'Valladolid', code: '47', aliases: ['valladolid', 'laguna de duero', 'medina del campo'] },
	zamora: { label: 'Zamora', code: '49', aliases: ['zamora'] },
	zaragoza: { label: 'Zaragoza', code: '50', aliases: ['zaragoza', 'saragossa', 'calatayud', 'utebo'] }
} as const satisfies Record<string, Province>

export type ProvinceId = keyof typeof PROVINCES

export const PROVINCE_IDS = Object.keys(PROVINCES) as ProvinceId[]

/** The province filter's search: what the reader typed is in its name or one of its aliases, so "coruna" or "Bilbao" find it. */
export function provinceMatches(id: ProvinceId, query: string) {
	const text = normalize(query)
	const province: Province = PROVINCES[id]
	return normalize(province.label).includes(text) || province.aliases.some(alias => alias.includes(text))
}
