import { Redirect } from 'expo-router';
/** The sandbox checkout returns to tds://payment/<id>; the register screen reads the result, so just land on passes. */
export default function PaymentReturn() { return <Redirect href="/passes" />; }
