/*
  Face database for the proof of concept: the demo participants below.
  Face templates are NOT part of this file or the website: they are created on the demo device at sign-up
  and kept in that browser only (see src/store/faces.ts).
  profilePhoto: the person's public UM Expert profile photo, served from /faces, offered as a one-click option
  at sign-up. Signing up still needs consent, and the template is still made on the device.
  Dean and Deputy Dean details are from umexpert.um.edu.my.
*/

export interface FacePerson {
  id: string
  name: string
  designation: string
  organisation: string
  email: string
  idNo: string
  color: string
  profilePhoto?: string // file name in public/faces
  short?: string // how to refer to them in sentences, when the first word of the name is a title
}

export const facePeople: FacePerson[] = [
  { id: 'fp-pranav', name: 'Pranav Kuri', designation: 'CTO', organisation: 'Metgabb Sdn Bhd', email: 'mark.k@metgabb.com', idNo: 'DEMO-0001', color: '#2f55d4' },
  {
    id: 'fp-nik-nazri',
    name: 'Prof. Ir. Dr. Nik Nazri Nik Ghazali',
    designation: 'Dean',
    organisation: 'Faculty of Engineering, Universiti Malaya',
    email: 'nik_nazri@um.edu.my',
    idNo: 'DEMO-0002',
    color: '#0e7c6b',
    profilePhoto: 'nik-nazri.jpg',
    short: 'Prof. Nik Nazri',
  },
  {
    id: 'fp-nasrul-anuar',
    name: 'Assoc. Prof. Ir. Dr. Nasrul Anuar Abd Razak',
    designation: 'Deputy Dean (Development)',
    organisation: 'Faculty of Engineering, Universiti Malaya',
    email: 'nasrul.anuar@um.edu.my',
    idNo: 'DEMO-0003',
    color: '#8a3ffc',
    profilePhoto: 'nasrul-anuar.jpg',
    short: 'Dr. Nasrul',
  },
]

export const facePersonById = (id: string) => facePeople.find((p) => p.id === id)
